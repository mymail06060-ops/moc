import type { Request, Response } from "express";
import * as XLSX from "xlsx";
import fs from "fs/promises";
import { importJobRegistry, type ImportJob } from "../models/importJob";
import { storage } from "../storage";
import { getDatasetConfig } from "../services/powerbi/datasets";
import { commitPhcImport } from "../services/importers/phcImporter";

export function requireJob(req: Request, res: Response): ImportJob | undefined {
  const job = importJobRegistry.get(req.params.jobId);
  if (!job) {
    res.status(404).json({ error: "Job not found" });
    return undefined;
  }
  return job;
}

export function statusHandler(req: Request, res: Response) {
  const job = requireJob(req, res);
  if (!job) return;

  if (job.status === "READY") {
    res.json(job.toReadyResponse());
  } else {
    res.json(job.toStatusResponse());
  }
}

export async function previewHandler(req: Request, res: Response) {
  const job = requireJob(req, res);
  if (!job) return;

  if (job.status !== "READY" || !job.stagingFilePath) {
    res.status(409).json({ error: "Job is not ready for preview", status: job.status });
    return;
  }

  try {
    const buffer = await fs.readFile(job.stagingFilePath);
    const workbook = XLSX.read(buffer, { type: "buffer" });
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    const rows: Record<string, unknown>[] = XLSX.utils.sheet_to_json(sheet, { defval: null });
    res.json({
      job_id: job.id,
      columns: job.validation?.columns ?? Object.keys(rows[0] ?? {}),
      rows: rows.slice(0, 100),
      total_rows: rows.length,
    });
  } catch (err) {
    res.status(500).json({ error: "Could not read staged file for preview" });
  }
}

export async function fileHandler(req: Request, res: Response) {
  const job = requireJob(req, res);
  if (!job) return;

  if (!job.stagingFilePath || !job.storedFilename) {
    res.status(409).json({ error: "No staged file for this job" });
    return;
  }

  res.download(job.stagingFilePath, job.storedFilename);
}

export async function commitHandler(req: Request, res: Response) {
  const job = requireJob(req, res);
  if (!job) return;

  if (job.status !== "READY") {
    res.status(409).json({ error: "Job is not ready to commit", status: job.status });
    return;
  }
  if (!job.validation || !["PASSED", "PASSED_WITH_WARNINGS"].includes(job.validation.validationStatus)) {
    res.status(422).json({ error: "Only PASSED or PASSED_WITH_WARNINGS jobs may be committed" });
    return;
  }
  if (!job.stagingFilePath || !job.resolvedMonth) {
    res.status(409).json({ error: "Job is missing required staged data" });
    return;
  }

  // Duplicate-protection: has this exact dashboard version already been imported?
  // Only meaningful for Electronic Import jobs, which carry a dashboard_update_date;
  // Manual Upload has no such concept to key off.
  if (job.dashboardUpdateDate) {
    const duplicate = await storage.findPreviousImport(
      job.params.dataset,
      job.params.year,
      job.resolvedMonth,
      job.dashboardUpdateDate,
    );
    if (duplicate) {
      res.status(409).json({
        error: "This dashboard version has already been imported.",
        previous_import_id: duplicate.id,
        imported_at: duplicate.importedAt,
      });
      return;
    }
  }

  const importedBy = (req as any).user?.username ?? "system";

  try {
    job.setStatus("IMPORTING");
    if (job.auditLogId) {
      await storage.updateAuditLog(job.auditLogId, { status: "IMPORTING" });
    }

    const datasetConfig = getDatasetConfig(job.params.dataset);
    const result = await commitPhcImport({
      importJobId: job.id,
      filePath: job.stagingFilePath,
      dataset: datasetConfig,
      reportYear: job.params.year,
      reportMonth: job.resolvedMonth,
      importedBy,
    });

    job.importedAt = new Date();
    job.setStatus("COMPLETED", `Imported ${result.insertedRows} row(s).`);

    if (job.auditLogId) {
      await storage.updateAuditLog(job.auditLogId, {
        status: "COMPLETED",
        importedAt: job.importedAt,
        importedBy,
      });
    }

    res.json({ job_id: job.id, status: "COMPLETED", inserted_rows: result.insertedRows });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    job.fail("IMPORTING", message);
    if (job.auditLogId) {
      await storage.updateAuditLog(job.auditLogId, {
        status: "FAILED",
        errorStep: "IMPORTING",
        errorMessage: message,
      });
    }
    res.status(500).json({ error: "Import failed and was rolled back", detail: message });
  }
}

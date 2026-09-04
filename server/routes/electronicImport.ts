import { Router } from "express";
import { importJobRegistry, ImportJob } from "../models/importJob";
import { storage } from "../storage";
import { getDatasetConfig, DATASETS } from "../services/powerbi/datasets";
import { runPowerBiExport, loadPowerBiEnvConfig } from "../services/powerbi/orchestrator";
import { validatePhcExport } from "../services/validation/phcValidator";
import { statusHandler, previewHandler, fileHandler, commitHandler } from "./importJobHandlers";

const router = Router();

router.get("/datasets", (_req, res) => {
  res.json({ datasets: Object.keys(DATASETS) });
});

router.post("/start", async (req, res) => {
  const { dataset, year, month } = req.body ?? {};

  if (typeof dataset !== "string" || !DATASETS[dataset]) {
    res.status(400).json({ error: `Unknown or missing dataset. Expected one of: ${Object.keys(DATASETS).join(", ")}` });
    return;
  }
  const yearNum = Number(year);
  if (!Number.isInteger(yearNum) || yearNum < 2000 || yearNum > 2100) {
    res.status(400).json({ error: "year must be a valid 4-digit year" });
    return;
  }
  if (month !== "latest" && typeof month !== "string") {
    res.status(400).json({ error: 'month must be "latest" or an explicit month name' });
    return;
  }

  let envConfig;
  try {
    envConfig = loadPowerBiEnvConfig();
  } catch {
    res.status(500).json({
      error: "Electronic import is not configured. Set MOH_BI_URL, MOH_BI_USERNAME and MOH_BI_PASSWORD.",
    });
    return;
  }

  const job = importJobRegistry.create({ dataset, year: yearNum, month });

  const auditRow = await storage.createAuditLog({
    source: "MOH Power BI",
    dataset,
    reportYear: yearNum,
    status: "STARTED",
  });
  job.auditLogId = auditRow.id;

  res.status(202).json({ job_id: job.id, status: job.status });

  // Runs after the response is sent — the client polls GET /:jobId for progress.
  runElectronicImportJob(job, envConfig).catch(() => {
    // runPowerBiExport already recorded the failure on the job; nothing else to do here.
  });
});

async function runElectronicImportJob(job: ImportJob, envConfig: { url: string; username: string; password: string }) {
  try {
    await runPowerBiExport(job, envConfig);
  } catch {
    if (job.auditLogId) {
      await storage.updateAuditLog(job.auditLogId, {
        status: "FAILED",
        errorStep: job.errorStep,
        errorMessage: job.errorMessage,
      });
    }
    return;
  }

  if (job.auditLogId) {
    await storage.updateAuditLog(job.auditLogId, {
      status: "DOWNLOADED",
      reportMonth: job.resolvedMonth,
      dashboardUpdateDate: job.dashboardUpdateDate,
      sourceFilename: job.sourceFilename,
      storedFilename: job.storedFilename,
      downloadedAt: job.downloadedAt,
    });
  }

  job.setStatus("VALIDATING");
  const datasetConfig = getDatasetConfig(job.params.dataset);
  const validation = await validatePhcExport({
    filePath: job.stagingFilePath!,
    format: job.fileFormat!,
    dataset: datasetConfig,
    expectedYear: job.params.year,
    expectedMonth: job.resolvedMonth!,
  });
  job.validation = validation;
  job.validatedAt = new Date();

  if (validation.validationStatus === "FAILED") {
    job.fail("VALIDATING", validation.errors.map((e) => e.message).join("; ") || "Validation failed.");
  } else {
    job.setStatus("READY");
  }

  if (job.auditLogId) {
    await storage.updateAuditLog(job.auditLogId, {
      status: job.status,
      validatedAt: job.validatedAt,
      rowCount: validation.rowCount,
      validRows: validation.validRows,
      invalidRows: validation.invalidRows,
      warningCount: validation.warnings.length,
      warnings: validation.warnings.map((w) => w.message),
      errorStep: job.errorStep,
      errorMessage: job.errorMessage,
    });
  }
}

router.get("/:jobId", statusHandler);
router.get("/:jobId/preview", previewHandler);
router.get("/:jobId/file", fileHandler);
router.post("/:jobId/commit", commitHandler);

export default router;

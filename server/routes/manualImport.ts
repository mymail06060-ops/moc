import { Router } from "express";
import multer from "multer";
import path from "path";
import fs from "fs/promises";
import { importJobRegistry } from "../models/importJob";
import { storage } from "../storage";
import { getDatasetConfig, DATASETS } from "../services/powerbi/datasets";
import { validatePhcExport } from "../services/validation/phcValidator";
import { statusHandler, previewHandler, fileHandler, commitHandler } from "./importJobHandlers";

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 25 * 1024 * 1024 } });
const DOWNLOAD_DIR = path.resolve(import.meta.dirname, "..", "downloads");

router.post("/upload", upload.single("file"), async (req, res) => {
  const { dataset, year, month } = req.body ?? {};
  const file = req.file;

  if (!file) {
    res.status(400).json({ error: "file is required" });
    return;
  }
  if (typeof dataset !== "string" || !DATASETS[dataset]) {
    res.status(400).json({ error: `Unknown or missing dataset. Expected one of: ${Object.keys(DATASETS).join(", ")}` });
    return;
  }
  const yearNum = Number(year);
  if (!Number.isInteger(yearNum)) {
    res.status(400).json({ error: "year must be a valid year" });
    return;
  }
  const monthName = typeof month === "string" && month.length > 0 ? month : "Unspecified";

  const format = file.originalname.toLowerCase().endsWith(".csv") ? "csv" : "xlsx";
  const datasetConfig = getDatasetConfig(dataset);

  const job = importJobRegistry.create({ dataset, year: yearNum, month: monthName });
  job.resolvedMonth = monthName;
  job.fileFormat = format;
  job.sourceFilename = file.originalname;

  await fs.mkdir(DOWNLOAD_DIR, { recursive: true });
  const storedFilename = `${datasetConfig.filenamePrefix}_manual_${job.id}.${format}`;
  const stagingFilePath = path.join(DOWNLOAD_DIR, storedFilename);
  await fs.writeFile(stagingFilePath, file.buffer);
  job.storedFilename = storedFilename;
  job.stagingFilePath = stagingFilePath;
  job.downloadedAt = new Date();

  const auditRow = await storage.createAuditLog({
    source: "Manual Upload",
    dataset,
    reportYear: yearNum,
    reportMonth: monthName,
    sourceFilename: job.sourceFilename,
    storedFilename,
    status: "VALIDATING",
  });
  job.auditLogId = auditRow.id;

  job.setStatus("VALIDATING");
  const validation = await validatePhcExport({
    filePath: stagingFilePath,
    format,
    dataset: datasetConfig,
    expectedYear: yearNum,
    expectedMonth: monthName,
  });
  job.validation = validation;
  job.validatedAt = new Date();

  if (validation.validationStatus === "FAILED") {
    job.fail("VALIDATING", validation.errors.map((e) => e.message).join("; ") || "Validation failed.");
  } else {
    job.setStatus("READY");
  }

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

  res.status(job.status === "FAILED" ? 422 : 200).json(
    job.status === "FAILED" ? job.toStatusResponse() : job.toReadyResponse(),
  );
});

router.get("/:jobId", statusHandler);
router.get("/:jobId/preview", previewHandler);
router.get("/:jobId/file", fileHandler);
router.post("/:jobId/commit", commitHandler);

export default router;

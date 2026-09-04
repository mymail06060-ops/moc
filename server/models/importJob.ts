import { randomUUID } from "crypto";
import type { ImportJobStatus } from "@shared/schema";

export interface ValidationWarning {
  code: string;
  message: string;
}

export interface ValidationResult {
  rowCount: number;
  validRows: number;
  invalidRows: number;
  warnings: ValidationWarning[];
  errors: ValidationWarning[];
  validationStatus: "PASSED" | "PASSED_WITH_WARNINGS" | "FAILED";
  columns: string[];
}

export interface DebugArtifact {
  screenshotPath?: string;
  pageUrl?: string;
  pageTitle?: string;
  visibleTextSnippet?: string;
}

// Percent progress checkpoint for each pipeline stage — drives the frontend progress bar.
export const STATUS_PROGRESS: Record<ImportJobStatus, number> = {
  STARTED: 2,
  AUTHENTICATING: 10,
  OPENING_REPORT: 20,
  SELECTING_DATASET: 30,
  SELECTING_YEAR: 40,
  SELECTING_MONTH: 50,
  READING_UPDATE_DATE: 60,
  EXPORTING: 70,
  DOWNLOADED: 80,
  VALIDATING: 90,
  READY: 100,
  IMPORTING: 95,
  COMPLETED: 100,
  FAILED: 100,
};

export const STATUS_MESSAGE: Record<ImportJobStatus, string> = {
  STARTED: "Starting import job...",
  AUTHENTICATING: "Authenticating with MOH Power BI...",
  OPENING_REPORT: "Opening Model of Care dashboard...",
  SELECTING_DATASET: "Opening dataset page...",
  SELECTING_YEAR: "Selecting year...",
  SELECTING_MONTH: "Detecting latest available month...",
  READING_UPDATE_DATE: "Reading dashboard update date...",
  EXPORTING: "Exporting table data...",
  DOWNLOADED: "Download complete. Validating file...",
  VALIDATING: "Validating file...",
  READY: "Ready for review.",
  IMPORTING: "Importing into database...",
  COMPLETED: "Import completed.",
  FAILED: "Import failed.",
};

export interface ImportJobParams {
  dataset: string;
  year: number;
  month: "latest" | string;
}

export class ImportJob {
  readonly id: string;
  readonly params: ImportJobParams;
  status: ImportJobStatus = "STARTED";
  message: string = STATUS_MESSAGE.STARTED;
  progress: number = STATUS_PROGRESS.STARTED;
  errorStep?: string;
  errorMessage?: string;
  debug?: DebugArtifact;

  resolvedMonth?: string;
  dashboardUpdateDate?: string; // YYYY-MM-DD, read from the dashboard, never the server clock
  sourceFilename?: string;
  storedFilename?: string;
  stagingFilePath?: string;
  fileFormat?: "xlsx" | "csv";

  validation?: ValidationResult;
  auditLogId?: string;

  startedAt: Date = new Date();
  downloadedAt?: Date;
  validatedAt?: Date;
  importedAt?: Date;

  constructor(params: ImportJobParams) {
    this.id = randomUUID();
    this.params = params;
  }

  setStatus(status: ImportJobStatus, message?: string) {
    this.status = status;
    this.progress = STATUS_PROGRESS[status];
    this.message = message ?? STATUS_MESSAGE[status];
  }

  fail(step: string, message: string, debug?: DebugArtifact) {
    this.status = "FAILED";
    this.progress = 100;
    this.errorStep = step;
    this.errorMessage = message;
    this.message = message;
    this.debug = debug;
  }

  toStatusResponse() {
    return {
      job_id: this.id,
      status: this.status,
      progress: this.progress,
      message: this.message,
      ...(this.status === "FAILED"
        ? { error_step: this.errorStep, error_message: this.errorMessage }
        : {}),
    };
  }

  toReadyResponse() {
    return {
      job_id: this.id,
      status: this.status,
      dataset: this.params.dataset,
      year: this.params.year,
      month: this.resolvedMonth,
      dashboard_update_date: this.dashboardUpdateDate,
      filename: this.storedFilename,
      row_count: this.validation?.rowCount ?? 0,
      valid_rows: this.validation?.validRows ?? 0,
      invalid_rows: this.validation?.invalidRows ?? 0,
      warnings: this.validation?.warnings.map((w) => w.message) ?? [],
      validation_status: this.validation?.validationStatus,
    };
  }
}

class ImportJobRegistry {
  private jobs = new Map<string, ImportJob>();

  create(params: ImportJobParams): ImportJob {
    const job = new ImportJob(params);
    this.jobs.set(job.id, job);
    return job;
  }

  get(id: string): ImportJob | undefined {
    return this.jobs.get(id);
  }
}

export const importJobRegistry = new ImportJobRegistry();

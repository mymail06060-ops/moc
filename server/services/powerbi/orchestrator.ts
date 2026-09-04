import path from "path";
import fs from "fs/promises";
import { PowerBiClient } from "./client";
import { loginIfRequired } from "./auth";
import { waitForReportLoaded, openDatasetPage } from "./navigation";
import { selectYear, selectLatestMonth, readDashboardUpdateDate } from "./filters";
import { exportTableData } from "./export";
import { getDatasetConfig } from "./datasets";
import { StepError, HumanInteractionRequiredError } from "./errors";
import type { ImportJob } from "../../models/importJob";

const DOWNLOAD_DIR = path.resolve(import.meta.dirname, "..", "..", "downloads");

// eslint-disable-next-line no-control-regex
const ANSI_PATTERN = /\x1b\[[0-9;]*m/g;
function stripAnsi(text: string): string {
  return text.replace(ANSI_PATTERN, "");
}

export interface PowerBiEnvConfig {
  url: string;
  username: string;
  password: string;
}

export function loadPowerBiEnvConfig(): PowerBiEnvConfig {
  const url = process.env.MOH_BI_URL;
  const username = process.env.MOH_BI_USERNAME;
  const password = process.env.MOH_BI_PASSWORD;
  if (!url || !username || !password) {
    throw new StepError(
      "STARTED",
      "MOH_BI_URL, MOH_BI_USERNAME and MOH_BI_PASSWORD must be set as environment variables.",
    );
  }
  return { url, username, password };
}

/**
 * Runs the full "open dashboard -> auth -> select dataset/year/month -> read update
 * date -> export table" workflow for `job`, mutating its status as it goes. Never
 * touches the database or does validation — that happens after this returns.
 */
export async function runPowerBiExport(job: ImportJob, env: PowerBiEnvConfig): Promise<void> {
  const datasetConfig = getDatasetConfig(job.params.dataset);
  const client = new PowerBiClient();

  try {
    const page = await client.launch();

    job.setStatus("AUTHENTICATING");
    await page.goto(env.url, { waitUntil: "domcontentloaded", timeout: 60000 });
    await loginIfRequired(page, { username: env.username, password: env.password });

    job.setStatus("OPENING_REPORT");
    await waitForReportLoaded(page);

    job.setStatus("SELECTING_DATASET", `Opening ${datasetConfig.pageName}...`);
    await openDatasetPage(page, datasetConfig.pageName);

    job.setStatus("SELECTING_YEAR", `Selecting year ${job.params.year}...`);
    await selectYear(page, job.params.year);

    job.setStatus("SELECTING_MONTH", "Detecting latest available month...");
    const resolvedMonth = await selectLatestMonth(page);
    job.resolvedMonth = resolvedMonth;
    job.setStatus("SELECTING_MONTH", `Selecting ${resolvedMonth}...`);

    job.setStatus("READING_UPDATE_DATE");
    const { iso } = await readDashboardUpdateDate(page);
    job.dashboardUpdateDate = iso;

    job.setStatus("EXPORTING", "Scrolling to PHC table and opening Export data...");
    const exportResult = await exportTableData(page, datasetConfig.facilityColumn, DOWNLOAD_DIR);

    const finalName = `${datasetConfig.filenamePrefix}_${iso}.${exportResult.format}`;
    const finalPath = path.join(DOWNLOAD_DIR, finalName);
    if (exportResult.filePath !== finalPath) {
      await fs.rename(exportResult.filePath, finalPath);
    }

    job.sourceFilename = exportResult.originalFilename;
    job.storedFilename = finalName;
    job.stagingFilePath = finalPath;
    job.fileFormat = exportResult.format;
    job.downloadedAt = new Date();
    job.setStatus("DOWNLOADED");
  } catch (err) {
    const debug = await client.captureDebug(job.id);
    if (err instanceof HumanInteractionRequiredError) {
      job.fail(err.step, stripAnsi(err.message), debug);
    } else if (err instanceof StepError) {
      job.fail(err.step, stripAnsi(err.message), debug);
    } else {
      job.fail(job.status, stripAnsi(err instanceof Error ? err.message : String(err)), debug);
    }
    throw err;
  } finally {
    await client.close();
  }
}

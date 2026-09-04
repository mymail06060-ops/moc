import type { Page, Locator } from "playwright";
import path from "path";
import fs from "fs/promises";
import { allFrames, findFirstVisible, ariaLabelStrategies } from "./selectors";
import { StepError } from "./errors";

/**
 * Finds the main data table visual (as opposed to KPI cards/charts elsewhere on the
 * page) by looking for a visual container that renders a grid/table role, and that
 * contains the dataset's facility column header (e.g. "PHC") to confirm it's the
 * right table rather than some other tabular visual.
 */
export async function locateDataTableVisual(page: Page, facilityColumnHeader: string): Promise<Locator> {
  for (const scope of allFrames(page)) {
    const tableCandidates = scope.locator('[role="grid"], .tableEx, .pivotTable, [aria-label*="table" i]');
    const count = await tableCandidates.count().catch(() => 0);
    for (let i = 0; i < count; i++) {
      const candidate = tableCandidates.nth(i);
      const hasHeader = await candidate
        .getByText(facilityColumnHeader, { exact: false })
        .first()
        .isVisible({ timeout: 500 })
        .catch(() => false);
      if (hasHeader) {
        return candidate;
      }
    }
  }
  throw new StepError(
    "EXPORTING",
    `Could not identify the data table visual (expected a grid/table containing a "${facilityColumnHeader}" column).`,
  );
}

async function openVisualMoreOptionsMenu(tableVisual: Locator, page: Page) {
  await tableVisual.scrollIntoViewIfNeeded().catch(() => undefined);
  await tableVisual.hover().catch(() => undefined);
  await page.waitForTimeout(300); // Power BI reveals the visual header icons on hover

  const container = tableVisual.locator(
    "xpath=ancestor-or-self::*[contains(@class,'visual')][1]",
  );
  const moreOptionsStrategies = [
    () => container.locator('[aria-label="More options"]').first(),
    () => container.getByRole("button", { name: /more options/i }).first(),
    () => container.locator('button[title="More options"]').first(),
    () => container.locator('.vcMenuBtn, .visualHeaderItem[aria-label*="More"]').first(),
  ];
  for (const strategy of moreOptionsStrategies) {
    const locator = strategy();
    if (await locator.isVisible({ timeout: 1500 }).catch(() => false)) {
      await locator.click();
      return;
    }
  }

  // Fallback: search across all frames for a "More options" affordance near any visible visual.
  const found = await findFirstVisible(page, ariaLabelStrategies("More options"), 3000);
  if (!found) {
    throw new StepError(
      "EXPORTING",
      'Could not locate the "More options" (...) menu button for the data table visual.',
    );
  }
  await found.click();
}

async function clickMenuItem(page: Page, text: string, step: string) {
  const exact = new RegExp(`^\\s*${text}\\s*$`, "i");
  for (const scope of allFrames(page)) {
    const candidates = [
      scope.getByRole("menuitem", { name: exact }),
      scope.getByRole("button", { name: exact }),
      scope.getByText(exact),
    ];
    for (const locator of candidates) {
      if (await locator.first().isVisible({ timeout: 1000 }).catch(() => false)) {
        await locator.first().click();
        return;
      }
    }
  }
  throw new StepError(step, `Could not find the "${text}" menu item.`);
}

export interface ExportResult {
  filePath: string;
  originalFilename: string;
  format: "xlsx" | "csv";
}

export async function exportTableData(
  page: Page,
  facilityColumnHeader: string,
  downloadDir: string,
): Promise<ExportResult> {
  const tableVisual = await locateDataTableVisual(page, facilityColumnHeader);
  await openVisualMoreOptionsMenu(tableVisual, page);
  await clickMenuItem(page, "Export data", "EXPORTING");

  // An export-format dialog may appear ("Summarized data" vs "Underlying data", file type choice).
  await page.waitForTimeout(500);
  await clickMenuItem(page, "Summarized data", "EXPORTING").catch(() => undefined);

  const excelOption = page.getByText(/\.xlsx|Excel/i).first();
  const hasExcelOption = await excelOption.isVisible({ timeout: 1500 }).catch(() => false);
  if (hasExcelOption) {
    await excelOption.click().catch(() => undefined);
  }

  const [download] = await Promise.all([
    page.waitForEvent("download", { timeout: 30000 }),
    (async () => {
      const exportConfirm = page.getByRole("button", { name: /^export$/i }).first();
      if (await exportConfirm.isVisible({ timeout: 1000 }).catch(() => false)) {
        await exportConfirm.click();
      }
    })(),
  ]).catch(() => {
    throw new StepError("EXPORTING", "Clicked Export data but no file download started within 30s.");
  });

  const suggested = download.suggestedFilename();
  const format: "xlsx" | "csv" = suggested.toLowerCase().endsWith(".csv") ? "csv" : "xlsx";
  await fs.mkdir(downloadDir, { recursive: true });
  const filePath = path.join(downloadDir, suggested);
  await download.saveAs(filePath);

  return { filePath, originalFilename: suggested, format };
}

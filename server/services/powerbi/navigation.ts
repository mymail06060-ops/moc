import type { Page } from "playwright";
import { findFirstVisible, textStrategies, waitForSpinnerGone, waitForNetworkQuiet } from "./selectors";
import { StepError } from "./errors";

/** Wait until the Power BI report shell has rendered (canvas/visuals present, not just the loading page). */
export async function waitForReportLoaded(page: Page, timeoutMs = 45000) {
  await waitForNetworkQuiet(page, Math.min(timeoutMs, 20000));
  const contentIndicators = [
    'visual-container',
    '[data-testid="visual-container"]',
    ".reportCanvas",
    "iframe",
  ];
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    for (const sel of contentIndicators) {
      const found = await page
        .locator(sel)
        .first()
        .isVisible({ timeout: 500 })
        .catch(() => false);
      if (found) {
        await waitForSpinnerGone(page, 10000);
        return;
      }
    }
    await page.waitForTimeout(500);
  }
  throw new StepError("OPENING_REPORT", "Power BI report did not finish loading within the timeout.");
}

/** Click the dataset's page/tab in the report navigation (upper nav, page tabs, or menu — wherever it renders). */
export async function openDatasetPage(page: Page, pageName: string) {
  const locator = await findFirstVisible(page, textStrategies(pageName), 8000);
  if (!locator) {
    throw new StepError(
      "SELECTING_DATASET",
      `Could not locate a navigation item for "${pageName}". Inspected page text, ARIA labels, buttons, links, ` +
        `menu items and tabs across the main page and all iframes.`,
    );
  }
  await locator.click();
  await waitForReportLoaded(page);
}

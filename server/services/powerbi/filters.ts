import type { Page, Frame, Locator } from "playwright";
import { allFrames, waitForSpinnerGone, waitForNetworkQuiet } from "./selectors";
import { StepError } from "./errors";
import { MONTH_ORDER } from "./datasets";

/**
 * Power BI slicers render as either (a) a dropdown that must be opened before its
 * options are visible, or (b) an always-visible list/checkbox group. We handle both:
 * first look for already-visible option text; if none found, look for a slicer
 * header/toggle near `labelHint` and click it open, then look again.
 */
async function openSlicerNear(page: Page, labelHint: string): Promise<void> {
  const toggleSelectors = [
    `[aria-label*="${labelHint}" i] [aria-label*="dropdown" i]`,
    `[title*="${labelHint}" i]`,
  ];
  for (const scope of allFrames(page)) {
    // Slicer header containing the label, e.g. a "Year" or "Month" titled slicer visual.
    const header = scope.locator(`text=/^${labelHint}$/i`).first();
    if (await header.isVisible({ timeout: 500 }).catch(() => false)) {
      const container = header.locator(
        "xpath=ancestor::*[contains(@class,'visual') or contains(@class,'slicer')][1]",
      );
      const dropdownToggle = container
        .locator('[aria-label*="dropdown" i], .dropdown-icon, .slicer-dropdown-icon')
        .first();
      if (await dropdownToggle.isVisible({ timeout: 500 }).catch(() => false)) {
        await dropdownToggle.click().catch(() => undefined);
        return;
      }
      // Not a dropdown affordance — likely an always-visible list slicer; nothing to open.
      return;
    }
    for (const sel of toggleSelectors) {
      const toggle = scope.locator(sel).first();
      if (await toggle.isVisible({ timeout: 300 }).catch(() => false)) {
        await toggle.click().catch(() => undefined);
        return;
      }
    }
  }
}

async function findOptionLocator(page: Page, text: string): Promise<Locator | null> {
  const exact = new RegExp(`^\\s*${text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*$`, "i");
  for (const scope of allFrames(page)) {
    const candidates = [
      scope.getByRole("listitem", { name: exact }),
      scope.getByRole("checkbox", { name: exact }),
      scope.getByRole("option", { name: exact }),
      scope.locator(".slicerItemContainer", { hasText: exact }),
      scope.getByText(exact),
    ];
    for (const locator of candidates) {
      if (await locator.first().isVisible({ timeout: 400 }).catch(() => false)) {
        return locator.first();
      }
    }
  }
  return null;
}

export async function selectYear(page: Page, year: number) {
  await openSlicerNear(page, "Year");
  const option = await findOptionLocator(page, String(year));
  if (!option) {
    throw new StepError("SELECTING_YEAR", `Could not find year "${year}" in the Year slicer.`);
  }
  await option.click();
  await waitForSpinnerGone(page);
  await waitForNetworkQuiet(page, 8000);
}

/** Collects the set of month names currently rendered by the Month slicer. */
async function readAvailableMonths(page: Page): Promise<string[]> {
  await openSlicerNear(page, "Month");
  const found = new Set<string>();
  for (const scope of allFrames(page)) {
    for (const month of MONTH_ORDER) {
      const re = new RegExp(`\\b${month}\\b`, "i");
      const visible = await scope
        .getByText(re)
        .first()
        .isVisible({ timeout: 300 })
        .catch(() => false);
      if (visible) found.add(month);
    }
  }
  return Array.from(found);
}

/** Reads whichever months are present and selects the latest one (never hard-coded). */
export async function selectLatestMonth(page: Page): Promise<string> {
  const available = await readAvailableMonths(page);
  if (available.length === 0) {
    throw new StepError(
      "SELECTING_MONTH",
      "Could not read any month names from the Month slicer — it may be rendered differently than expected.",
    );
  }
  const latest = available.sort(
    (a, b) => MONTH_ORDER.indexOf(a as any) - MONTH_ORDER.indexOf(b as any),
  ).at(-1)!;

  const option = await findOptionLocator(page, latest);
  if (!option) {
    throw new StepError("SELECTING_MONTH", `Detected latest month "${latest}" but could not click it.`);
  }
  await option.click();
  await waitForSpinnerGone(page);
  await waitForNetworkQuiet(page, 8000);
  return latest;
}

const DATE_TEXT_PATTERN = /(\d{1,2})[\s/-]([A-Za-z]{3,9})[\s/-](\d{2,4})/;

const MONTH_ABBR: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
  jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
};

/**
 * Reads the dashboard's own "last updated" date (upper-right corner), e.g. "03 Sep 26",
 * and converts it to YYYY-MM-DD. Never derived from the server/system clock.
 */
export async function readDashboardUpdateDate(page: Page): Promise<{ raw: string; iso: string }> {
  // Scan all visible body text (main page + every iframe) for the date pattern.
  for (const scope of allFrames(page)) {
    const body = await scope.locator("body").innerText({ timeout: 2000 }).catch(() => "");
    const match = body.match(DATE_TEXT_PATTERN);
    if (match) {
      const iso = parseDashboardDate(match);
      if (iso) return { raw: match[0], iso };
    }
  }
  throw new StepError(
    "READING_UPDATE_DATE",
    'Could not locate the dashboard "last updated" date text (expected a pattern like "03 Sep 26") in the upper-right area.',
  );
}

function parseDashboardDate(match: RegExpMatchArray): string | null {
  const day = parseInt(match[1], 10);
  const monthKey = match[2].slice(0, 3).toLowerCase();
  const month = MONTH_ABBR[monthKey];
  if (!month) return null;
  let year = parseInt(match[3], 10);
  if (year < 100) year += 2000;
  if (day < 1 || day > 31) return null;
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

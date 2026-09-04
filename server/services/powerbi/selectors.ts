import type { Page, Frame, Locator } from "playwright";

/**
 * Power BI embeds report content inside one or more iframes, and re-renders
 * pieces of the DOM as the user interacts with slicers/visuals. Every helper
 * here searches the main page AND every frame, and treats "not found yet" as
 * normal — callers are expected to retry/poll rather than fail on the first miss.
 */

export function allFrames(page: Page): (Page | Frame)[] {
  return [page, ...page.frames()];
}

/**
 * Try a list of locator-building strategies, across the page and every frame,
 * and return the first one that resolves to a visible, attached element.
 * Each strategy is tried on every frame before moving to the next strategy,
 * because a later strategy on the *right* frame beats an earlier strategy on
 * the wrong one.
 */
export async function findFirstVisible(
  page: Page,
  strategies: ((scope: Page | Frame) => Locator)[],
  timeoutMs = 4000,
): Promise<Locator | null> {
  for (const strategy of strategies) {
    for (const scope of allFrames(page)) {
      try {
        const locator = strategy(scope).first();
        await locator.waitFor({ state: "visible", timeout: timeoutMs });
        return locator;
      } catch {
        // not in this frame with this strategy — keep looking
      }
    }
  }
  return null;
}

/** Text-based click strategies for an element that may be a <button>, <div>, <span>, or SVG label. */
export function textStrategies(text: string): ((scope: Page | Frame) => Locator)[] {
  const exact = new RegExp(`^\\s*${escapeRegex(text)}\\s*$`, "i");
  return [
    (s) => s.getByRole("button", { name: exact }),
    (s) => s.getByRole("link", { name: exact }),
    (s) => s.getByRole("menuitem", { name: exact }),
    (s) => s.getByRole("tab", { name: exact }),
    (s) => s.getByLabel(exact),
    (s) => s.locator(`[aria-label="${text}"]`),
    (s) => s.getByText(exact),
    (s) => s.getByText(text, { exact: false }),
  ];
}

export function ariaLabelStrategies(labelSubstring: string): ((scope: Page | Frame) => Locator)[] {
  const re = new RegExp(escapeRegex(labelSubstring), "i");
  return [
    (s) => s.getByRole("button", { name: re }),
    (s) => s.locator(`[aria-label*="${labelSubstring}" i]`),
    (s) => s.locator(`button[title*="${labelSubstring}" i]`),
  ];
}

function escapeRegex(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function waitForNetworkQuiet(page: Page, timeoutMs = 15000) {
  try {
    await page.waitForLoadState("networkidle", { timeout: timeoutMs });
  } catch {
    // Power BI keeps background polling connections open, so networkidle
    // can legitimately never fire. Non-fatal — callers should also wait on
    // a content-based condition (spinner gone, expected text visible).
  }
}

/** Power BI's loading spinner / "Loading..." overlay — wait for it to disappear. */
export async function waitForSpinnerGone(page: Page, timeoutMs = 30000) {
  const spinnerSelectors = [
    '[data-testid="visual-spinner"]',
    ".spinner",
    "text=Loading...",
    '[aria-label="Loading"]',
  ];
  const start = Date.now();
  for (const scope of allFrames(page)) {
    for (const sel of spinnerSelectors) {
      try {
        const locator = scope.locator(sel).first();
        if (await locator.isVisible({ timeout: 500 }).catch(() => false)) {
          const remaining = Math.max(0, timeoutMs - (Date.now() - start));
          await locator
            .waitFor({ state: "hidden", timeout: remaining })
            .catch(() => undefined);
        }
      } catch {
        // ignore — spinner selector not present in this frame
      }
    }
  }
}

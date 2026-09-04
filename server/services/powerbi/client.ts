import { chromium, type Browser, type BrowserContext, type Page } from "playwright";
import path from "path";
import fs from "fs/promises";
import type { DebugArtifact } from "../../models/importJob";

const TEMP_DIR = path.resolve(import.meta.dirname, "..", "..", "temp");

export class PowerBiClient {
  private browser?: Browser;
  private context?: BrowserContext;
  page?: Page;

  async launch() {
    await fs.mkdir(TEMP_DIR, { recursive: true });
    this.browser = await chromium.launch({ headless: true });
    this.context = await this.browser.newContext({
      acceptDownloads: true,
      viewport: { width: 1600, height: 1000 },
    });
    this.page = await this.context.newPage();
    return this.page;
  }

  /** Best-effort debugging snapshot, sanitized: never touches form field values (which could hold a password). */
  async captureDebug(jobId: string): Promise<DebugArtifact> {
    if (!this.page) return {};
    const debug: DebugArtifact = {};
    try {
      debug.pageUrl = this.page.url();
      debug.pageTitle = await this.page.title().catch(() => undefined);
      const bodyText = await this.page
        .locator("body")
        .innerText({ timeout: 2000 })
        .catch(() => "");
      debug.visibleTextSnippet = bodyText.slice(0, 500);
      const screenshotPath = path.join(TEMP_DIR, `${jobId}-failure.png`);
      await this.page.screenshot({ path: screenshotPath, fullPage: false }).catch(() => undefined);
      debug.screenshotPath = screenshotPath;
    } catch {
      // debugging must never throw and mask the real error
    }
    return debug;
  }

  async close() {
    await this.page?.close().catch(() => undefined);
    await this.context?.close().catch(() => undefined);
    await this.browser?.close().catch(() => undefined);
  }
}

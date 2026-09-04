import type { Page } from "playwright";
import { StepError, HumanInteractionRequiredError } from "./errors";
import { allFrames } from "./selectors";

export interface Credentials {
  username: string;
  password: string;
}

const USERNAME_SELECTORS = [
  'input[type="email"]',
  'input[name="loginfmt"]', // Microsoft Entra / AAD-style login
  'input[name="username"]',
  'input[id="username"]',
  'input[autocomplete="username"]',
];

const PASSWORD_SELECTORS = [
  'input[type="password"]',
  'input[name="passwd"]',
  'input[autocomplete="current-password"]',
];

const MFA_INDICATORS = [
  "text=Verify your identity",
  "text=Enter code",
  "text=Approve sign in",
  "text=two-factor",
  "text=one-time",
  "text=authenticator app",
  "text=verification code",
  '[data-testid="mfa"]',
];

/**
 * Logs in only if a login form is actually present (the report may already be
 * publicly embedded / session-cached). Never logs credential values.
 */
export async function loginIfRequired(page: Page, creds: Credentials): Promise<void> {
  const usernameField = await findFirstInputAcrossFrames(page, USERNAME_SELECTORS, 5000);
  if (!usernameField) {
    return; // no login form detected — report may already be accessible
  }

  await usernameField.fill(creds.username);

  const submitAfterUsername = await tryClickSubmit(page);
  if (submitAfterUsername) {
    await page.waitForTimeout(1000);
  }

  const passwordField = await findFirstInputAcrossFrames(page, PASSWORD_SELECTORS, 8000);
  if (!passwordField) {
    await assertNoMfaChallenge(page);
    throw new StepError("AUTHENTICATING", "Login form appeared but no password field could be located.");
  }

  await passwordField.fill(creds.password);
  await tryClickSubmit(page);

  await page.waitForTimeout(1500);
  await assertNoMfaChallenge(page);
}

async function assertNoMfaChallenge(page: Page) {
  for (const scope of allFrames(page)) {
    for (const sel of MFA_INDICATORS) {
      const visible = await scope
        .locator(sel)
        .first()
        .isVisible({ timeout: 500 })
        .catch(() => false);
      if (visible) {
        throw new HumanInteractionRequiredError(
          "AUTHENTICATING",
          "The MOH portal is requesting multi-factor authentication (or another interactive security step). " +
            "This cannot and will not be automated — a human must complete this step manually in an interactive browser session.",
        );
      }
    }
  }
}

async function findFirstInputAcrossFrames(page: Page, selectors: string[], timeoutMs: number) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    for (const scope of allFrames(page)) {
      for (const sel of selectors) {
        const locator = scope.locator(sel).first();
        if (await locator.isVisible({ timeout: 200 }).catch(() => false)) {
          return locator;
        }
      }
    }
    await page.waitForTimeout(300);
  }
  return null;
}

async function tryClickSubmit(page: Page): Promise<boolean> {
  const submitStrategies = [
    'button[type="submit"]',
    'input[type="submit"]',
    "#idSIButton9", // Microsoft login "Sign in" button
    'button:has-text("Sign in")',
    'button:has-text("Next")',
    'button:has-text("Log in")',
    'button:has-text("Login")',
  ];
  for (const scope of allFrames(page)) {
    for (const sel of submitStrategies) {
      const locator = scope.locator(sel).first();
      if (await locator.isVisible({ timeout: 200 }).catch(() => false)) {
        await locator.click().catch(() => undefined);
        return true;
      }
    }
  }
  return false;
}

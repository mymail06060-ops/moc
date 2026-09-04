/** A step failed after exhausting our selector strategies — carries the step name for the audit log/UI. */
export class StepError extends Error {
  constructor(
    public readonly step: string,
    message: string,
  ) {
    super(message);
    this.name = "StepError";
  }
}

/**
 * The portal is asking for MFA / an interactive security step we must not attempt to
 * automate around. The workflow stops here and surfaces this to a human.
 */
export class HumanInteractionRequiredError extends StepError {
  constructor(step: string, message: string) {
    super(step, message);
    this.name = "HumanInteractionRequiredError";
  }
}

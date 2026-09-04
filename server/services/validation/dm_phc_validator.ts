// Thin, dataset-specific entry point requested by the project layout — the actual
// logic is shared across all PHC datasets in ./phcValidator.ts (config-driven).
import { validatePhcExport } from "./phcValidator";

export const validateDmPhcExport = validatePhcExport;

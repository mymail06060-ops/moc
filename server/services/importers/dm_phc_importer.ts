// Thin, dataset-specific entry point requested by the project layout — the actual
// logic is shared across all PHC datasets in ./phcImporter.ts (config-driven).
import { commitPhcImport } from "./phcImporter";

export const commitDmPhcImport = commitPhcImport;

import * as XLSX from "xlsx";
import fs from "fs/promises";
import { storage } from "../../storage";
import type { DatasetConfig } from "../powerbi/datasets";

export interface CommitParams {
  importJobId: string;
  filePath: string;
  dataset: DatasetConfig;
  reportYear: number;
  reportMonth: string;
  importedBy: string;
}

export interface CommitResult {
  insertedRows: number;
}

/** Re-reads the staged file and inserts valid rows inside a single transaction (all-or-nothing). */
export async function commitPhcImport(params: CommitParams): Promise<CommitResult> {
  const buffer = await fs.readFile(params.filePath);
  const workbook = XLSX.read(buffer, { type: "buffer" });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const rows: Record<string, unknown>[] = XLSX.utils.sheet_to_json(sheet, { defval: null });

  const insertedRows = await storage.insertDmPhcRecords(
    params.importJobId,
    params.reportYear,
    params.reportMonth,
    params.dataset.facilityColumn,
    rows,
  );

  return { insertedRows };
}

import * as XLSX from "xlsx";
import fs from "fs/promises";
import type { DatasetConfig } from "../powerbi/datasets";
import type { ValidationResult, ValidationWarning } from "../../models/importJob";

export interface ValidationParams {
  filePath: string;
  format: "xlsx" | "csv";
  dataset: DatasetConfig;
  expectedYear: number;
  expectedMonth: string;
}

/**
 * Opens the staged export (Excel or CSV) and runs the data-quality checks required
 * before a file may be previewed/committed. Shared across every PHC dataset —
 * per-dataset behavior comes entirely from `DatasetConfig`, not from duplicated code.
 */
export async function validatePhcExport(params: ValidationParams): Promise<ValidationResult> {
  const { filePath, dataset, expectedYear, expectedMonth } = params;

  const stat = await fs.stat(filePath).catch(() => null);
  if (!stat || stat.size === 0) {
    return failedResult("File is missing or empty (0 bytes).");
  }

  let workbook: XLSX.WorkBook;
  try {
    const buffer = await fs.readFile(filePath);
    workbook = XLSX.read(buffer, { type: "buffer" });
  } catch (err) {
    return failedResult(
      `File could not be opened as a spreadsheet (possibly a corrupted download or an HTML error page saved with the wrong extension). ${
        err instanceof Error ? err.message : ""
      }`.trim(),
    );
  }

  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  if (!sheet) {
    return failedResult("Workbook has no sheets.");
  }

  // Guard against an HTML error page renamed to .xlsx: a real workbook sheet always
  // has a populated range; a saved HTML page parses to an (almost) empty sheet.
  const rows: Record<string, unknown>[] = XLSX.utils.sheet_to_json(sheet, { defval: null });

  const errors: ValidationWarning[] = [];
  const warnings: ValidationWarning[] = [];

  if (rows.length === 0) {
    return failedResult("Exported file contains no rows (possibly an HTML error page, or an empty export).");
  }

  const actualColumns = Object.keys(rows[0]);
  const missingColumns = dataset.expectedColumns.filter((c) => !actualColumns.includes(c));
  if (missingColumns.length > 0) {
    errors.push({
      code: "MISSING_COLUMNS",
      message: `Missing expected column(s): ${missingColumns.join(", ")}`,
    });
  }
  const unexpectedColumns = actualColumns.filter((c) => !dataset.expectedColumns.includes(c));
  if (unexpectedColumns.length > 0) {
    warnings.push({
      code: "SCHEMA_CHANGE",
      message: `Unexpected column(s) not in the known schema: ${unexpectedColumns.join(", ")}`,
    });
  }

  const seenRowSignatures = new Set<string>();
  const seenFacilityPeriod = new Set<string>();
  let duplicateRowCount = 0;
  let duplicateFacilityPeriodCount = 0;
  let invalidRows = 0;

  const yearColumn = actualColumns.find((c) => /^(report[_ ]?)?year$/i.test(c));
  const monthColumn = actualColumns.find((c) => /^(report[_ ]?)?month$/i.test(c));
  if (!yearColumn) {
    warnings.push({
      code: "NO_YEAR_COLUMN",
      message: "Export has no explicit Year column — year is only verifiable via the slicer selection, not row data.",
    });
  }
  if (!monthColumn) {
    warnings.push({
      code: "NO_MONTH_COLUMN",
      message: "Export has no explicit Month column — month is only verifiable via the slicer selection, not row data.",
    });
  }

  rows.forEach((row, index) => {
    const rowIssues: string[] = [];

    const isCompletelyEmpty = Object.values(row).every((v) => v === null || v === "");
    if (isCompletelyEmpty) {
      rowIssues.push("completely empty row");
    }

    const facilityValue = row[dataset.facilityColumn];
    if (facilityValue === null || String(facilityValue).trim() === "") {
      rowIssues.push(`blank ${dataset.facilityColumn}`);
    }

    for (const col of dataset.numericColumns) {
      if (col in row && !isValidNumber(row[col])) {
        rowIssues.push(`invalid number in "${col}"`);
      }
    }

    for (const col of dataset.percentageColumns) {
      if (col in row) {
        const pct = parsePercent(row[col]);
        if (pct === null || pct < 0 || pct > 100) {
          rowIssues.push(`"${col}" out of expected 0-100% range`);
        }
      }
    }

    if (yearColumn && row[yearColumn] !== null && Number(row[yearColumn]) !== expectedYear) {
      rowIssues.push(`year "${row[yearColumn]}" does not match selected ${expectedYear}`);
    }
    if (monthColumn && row[monthColumn] !== null && String(row[monthColumn]).trim().toLowerCase() !== expectedMonth.toLowerCase()) {
      rowIssues.push(`month "${row[monthColumn]}" does not match selected ${expectedMonth}`);
    }

    const signature = JSON.stringify(row);
    if (seenRowSignatures.has(signature)) {
      duplicateRowCount++;
    }
    seenRowSignatures.add(signature);

    if (facilityValue) {
      const periodKey = `${facilityValue}|${row[yearColumn ?? ""] ?? expectedYear}|${
        row[monthColumn ?? ""] ?? expectedMonth
      }`;
      if (seenFacilityPeriod.has(periodKey)) {
        duplicateFacilityPeriodCount++;
      }
      seenFacilityPeriod.add(periodKey);
    }

    if (rowIssues.length > 0) {
      invalidRows++;
      if (rowIssues.length <= 3 || index < 5) {
        warnings.push({ code: "ROW_ISSUE", message: `Row ${index + 2}: ${rowIssues.join("; ")}` });
      }
    }
  });

  if (duplicateRowCount > 0) {
    warnings.push({ code: "DUPLICATE_ROWS", message: `${duplicateRowCount} duplicate row(s) detected.` });
  }
  if (duplicateFacilityPeriodCount > 0) {
    warnings.push({
      code: "DUPLICATE_FACILITY_PERIOD",
      message: `${duplicateFacilityPeriodCount} duplicate facility+period combination(s) detected.`,
    });
  }

  const rowCount = rows.length;
  const validRows = rowCount - invalidRows;

  let validationStatus: ValidationResult["validationStatus"];
  if (errors.length > 0 || validRows === 0) {
    validationStatus = "FAILED";
  } else if (warnings.length > 0 || invalidRows > 0) {
    validationStatus = "PASSED_WITH_WARNINGS";
  } else {
    validationStatus = "PASSED";
  }

  return {
    rowCount,
    validRows,
    invalidRows,
    warnings,
    errors,
    validationStatus,
    columns: actualColumns,
  };
}

function isValidNumber(value: unknown): boolean {
  if (value === null || value === undefined || value === "") return false;
  const n = typeof value === "number" ? value : Number(String(value).replace(/[,%]/g, ""));
  return Number.isFinite(n);
}

function parsePercent(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const str = String(value).trim();
  const isFraction = !str.includes("%") && Math.abs(Number(str)) <= 1 && str !== "0" && str !== "1";
  const n = Number(str.replace("%", ""));
  if (!Number.isFinite(n)) return null;
  return isFraction ? n * 100 : n;
}

function failedResult(message: string): ValidationResult {
  return {
    rowCount: 0,
    validRows: 0,
    invalidRows: 0,
    warnings: [],
    errors: [{ code: "FILE_INVALID", message }],
    validationStatus: "FAILED",
    columns: [],
  };
}

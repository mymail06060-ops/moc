// Config-driven dataset definitions. Adding a new PHC dataset means adding one
// entry here — the automation, validation, and filename logic all read from it.

export interface DatasetConfig {
  /** Dropdown label shown in the UI and accepted by the API. */
  label: string;
  /** Text to click in the Power BI navigation/menu to open this dataset's page. */
  pageName: string;
  /** Prefix used when building the staged export filename, e.g. dmphc_2026-09-03.xlsx */
  filenamePrefix: string;
  /** "latest" = auto-detect the most recent month present in the Month slicer. */
  monthMode: "latest" | "fixed";
  /** Expected columns the exported table must contain (validation). */
  expectedColumns: string[];
  /** Columns that must be numeric and, if percentages, within 0-100. */
  numericColumns: string[];
  percentageColumns: string[];
  /** Column that identifies a facility/PHC row (must not be blank). */
  facilityColumn: string;
}

export const MONTH_ORDER = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

export const DATASETS: Record<string, DatasetConfig> = {
  "Diabetes PHCs": {
    label: "Diabetes PHCs",
    pageName: "Diabetes PHCs",
    filenamePrefix: "dmphc",
    monthMode: "latest",
    expectedColumns: [
      "PHC",
      "Eligible",
      "Enrolled",
      "% Enrolled",
      "Tested with TBC",
      "% Tested with TBC",
      "Pts with TBC",
      "% Pts with TBC",
      "Controlled",
      "% Controlled",
    ],
    numericColumns: ["Eligible", "Enrolled", "Tested with TBC", "Pts with TBC", "Controlled"],
    percentageColumns: ["% Enrolled", "% Tested with TBC", "% Pts with TBC", "% Controlled"],
    facilityColumn: "PHC",
  },
  "Dyslipidemia PHCs": {
    label: "Dyslipidemia PHCs",
    pageName: "Dyslipidemia PHCs",
    filenamePrefix: "dlpphc",
    monthMode: "latest",
    expectedColumns: ["PHC", "Eligible", "Enrolled", "% Enrolled", "Controlled", "% Controlled"],
    numericColumns: ["Eligible", "Enrolled", "Controlled"],
    percentageColumns: ["% Enrolled", "% Controlled"],
    facilityColumn: "PHC",
  },
  "Hypertension PHCs": {
    label: "Hypertension PHCs",
    pageName: "Hypertension PHCs",
    filenamePrefix: "htnphc",
    monthMode: "latest",
    expectedColumns: ["PHC", "Eligible", "Enrolled", "% Enrolled", "Controlled", "% Controlled"],
    numericColumns: ["Eligible", "Enrolled", "Controlled"],
    percentageColumns: ["% Enrolled", "% Controlled"],
    facilityColumn: "PHC",
  },
  "Obesity PHCs": {
    label: "Obesity PHCs",
    pageName: "Obesity PHCs",
    filenamePrefix: "obphc",
    monthMode: "latest",
    expectedColumns: ["PHC", "Eligible", "Enrolled", "% Enrolled", "Controlled", "% Controlled"],
    numericColumns: ["Eligible", "Enrolled", "Controlled"],
    percentageColumns: ["% Enrolled", "% Controlled"],
    facilityColumn: "PHC",
  },
};

export function getDatasetConfig(dataset: string): DatasetConfig {
  const config = DATASETS[dataset];
  if (!config) {
    throw new Error(`Unknown dataset: ${dataset}`);
  }
  return config;
}

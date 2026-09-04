import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { useImportJobPolling } from "@/hooks/useImportJobPolling";
import { apiRequest } from "@/lib/queryClient";
import { RadioTower, Loader2, CheckCircle2, XCircle, Download, DatabaseZap, X } from "lucide-react";

const DATASETS = ["Diabetes PHCs", "Dyslipidemia PHCs", "Hypertension PHCs", "Obesity PHCs"];
const YEARS = [2026, 2025, 2024];
const API_BASE = "/api/electronic-import";

type ConnState = "Connected" | "Importing" | "Ready" | "Failed";

function deriveConnState(status: string | undefined): ConnState {
  if (!status) return "Connected";
  if (status === "READY" || status === "COMPLETED") return "Ready";
  if (status === "FAILED") return "Failed";
  return "Importing";
}

const STATE_STYLE: Record<ConnState, { tone: "default" | "success" | "warning" | "destructive" | "muted"; icon: JSX.Element }> = {
  Connected: { tone: "muted", icon: <RadioTower className="h-3.5 w-3.5" /> },
  Importing: { tone: "warning", icon: <Loader2 className="h-3.5 w-3.5 animate-spin" /> },
  Ready: { tone: "success", icon: <CheckCircle2 className="h-3.5 w-3.5" /> },
  Failed: { tone: "destructive", icon: <XCircle className="h-3.5 w-3.5" /> },
};

export function ElectronicImportPanel() {
  const [dataset, setDataset] = useState(DATASETS[0]);
  const [year, setYear] = useState(2026);
  const [jobId, setJobId] = useState<string | null>(null);
  const [committing, setCommitting] = useState(false);
  const [commitResult, setCommitResult] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);

  const status = useImportJobPolling(API_BASE, jobId);
  const connState = deriveConnState(status?.status);

  const handleFetch = async () => {
    setStartError(null);
    setCommitResult(null);
    setStarting(true);
    try {
      const res = await apiRequest(`${API_BASE}/start`, {
        method: "POST",
        body: JSON.stringify({ dataset, year, month: "latest" }),
      });
      setJobId(res.job_id);
    } catch (err) {
      setStartError(err instanceof Error ? err.message : "Failed to start import");
    } finally {
      setStarting(false);
    }
  };

  const handleCancel = () => {
    setJobId(null);
    setCommitResult(null);
    setStartError(null);
  };

  const handleCommit = async () => {
    if (!jobId) return;
    setCommitting(true);
    try {
      const res = await apiRequest(`${API_BASE}/${jobId}/commit`, { method: "POST" });
      setCommitResult(`Imported ${res.inserted_rows} row(s) into the database.`);
    } catch (err) {
      setCommitResult(err instanceof Error ? err.message : "Import failed");
    } finally {
      setCommitting(false);
    }
  };

  const isRunning = jobId !== null && status !== null && !["READY", "FAILED", "COMPLETED"].includes(status.status);

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Electronic Import</CardTitle>
            <CardDescription>Source: MOH Model of Care Power BI</CardDescription>
          </div>
          <Badge tone={STATE_STYLE[connState].tone}>
            {STATE_STYLE[connState].icon}
            {connState}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Dataset</label>
            <Select value={dataset} onChange={(e) => setDataset(e.target.value)} disabled={isRunning}>
              {DATASETS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </Select>
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Year</label>
            <Select value={year} onChange={(e) => setYear(Number(e.target.value))} disabled={isRunning}>
              {YEARS.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </Select>
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Month</label>
            <Select value="latest" disabled>
              <option value="latest">Latest Available</option>
            </Select>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Button onClick={handleFetch} disabled={starting || isRunning} data-testid="button-fetch-data">
            {starting || isRunning ? <Loader2 className="h-4 w-4 animate-spin" /> : <RadioTower className="h-4 w-4" />}
            Fetch Data
          </Button>
          {jobId && (
            <Button variant="outline" onClick={handleCancel} data-testid="button-cancel">
              <X className="h-4 w-4" />
              Cancel
            </Button>
          )}
        </div>

        {startError && <p className="text-sm text-destructive">{startError}</p>}

        {status && (
          <div className="flex flex-col gap-2 rounded-md border border-border bg-muted/40 p-4">
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium">{status.message}</span>
              <span className="text-muted-foreground">{status.progress ?? 0}%</span>
            </div>
            <Progress value={status.progress ?? 0} />
            {status.status === "FAILED" && (
              <div className="mt-1 text-sm text-destructive">
                <div className="font-semibold">Step: {status.error_step}</div>
                <div>{status.error_message}</div>
              </div>
            )}
          </div>
        )}

        {status && (status.status === "READY" || status.status === "COMPLETED") && (
          <div className="flex flex-col gap-4 rounded-md border border-border p-4">
            <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm sm:grid-cols-3">
              <Field label="Source" value="MOH Power BI" />
              <Field label="Dataset" value={status.dataset} />
              <Field label="Year" value={status.year} />
              <Field label="Month" value={status.month} />
              <Field label="Dashboard Update" value={status.dashboard_update_date} />
              <Field label="Filename" value={status.filename} mono />
              <Field label="Rows" value={status.row_count} />
              <Field label="Valid Rows" value={status.valid_rows} />
              <Field label="Invalid Rows" value={status.invalid_rows} />
              <Field
                label="Validation"
                value={
                  <Badge
                    tone={
                      status.validation_status === "PASSED"
                        ? "success"
                        : status.validation_status === "FAILED"
                          ? "destructive"
                          : "warning"
                    }
                  >
                    {status.validation_status}
                  </Badge>
                }
              />
            </div>
            {status.warnings && status.warnings.length > 0 && (
              <ul className="list-disc space-y-1 pl-5 text-xs text-amber-600 dark:text-amber-400">
                {status.warnings.slice(0, 8).map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            )}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button
                variant="outline"
                onClick={() => window.open(`${API_BASE}/${jobId}/preview`, "_blank")}
                data-testid="button-preview-data"
              >
                Preview Data
              </Button>
              <Button
                variant="outline"
                onClick={() => window.open(`${API_BASE}/${jobId}/file`, "_blank")}
                data-testid="button-download-source"
              >
                <Download className="h-4 w-4" />
                Download Source File
              </Button>
              <Button
                onClick={handleCommit}
                disabled={committing || status.validation_status === "FAILED"}
                data-testid="button-import-database"
              >
                <DatabaseZap className="h-4 w-4" />
                {committing ? "Importing..." : "Import to Database"}
              </Button>
            </div>
            {commitResult && <p className="text-sm">{commitResult}</p>}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function Field({ label, value, mono }: { label: string; value: React.ReactNode; mono?: boolean }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-xs uppercase tracking-wide text-muted-foreground">{label}</span>
      <span className={mono ? "font-mono text-xs" : ""}>{value ?? "—"}</span>
    </div>
  );
}

import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { UploadCloud, DatabaseZap } from "lucide-react";

const DATASETS = ["Diabetes PHCs", "Dyslipidemia PHCs", "Hypertension PHCs", "Obesity PHCs"];
const API_BASE = "/api/manual-import";

export function ManualUploadPanel() {
  const [dataset, setDataset] = useState(DATASETS[0]);
  const [year, setYear] = useState(2026);
  const [month, setMonth] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [committing, setCommitting] = useState(false);
  const [commitResult, setCommitResult] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleUpload = async () => {
    if (!file) return;
    setUploading(true);
    setError(null);
    setResult(null);
    setCommitResult(null);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("dataset", dataset);
      form.append("year", String(year));
      form.append("month", month);
      const res = await fetch(`${API_BASE}/upload`, { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error_message || data.error || "Upload failed");
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const handleCommit = async () => {
    if (!result?.job_id) return;
    setCommitting(true);
    try {
      const res = await fetch(`${API_BASE}/${result.job_id}/commit`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Import failed");
      setCommitResult(`Imported ${data.inserted_rows} row(s) into the database.`);
    } catch (err) {
      setCommitResult(err instanceof Error ? err.message : "Import failed");
    } finally {
      setCommitting(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Manual Upload</CardTitle>
        <CardDescription>Upload a previously exported Excel or CSV file directly.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Dataset</label>
            <Select value={dataset} onChange={(e) => setDataset(e.target.value)}>
              {DATASETS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </Select>
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Year</label>
            <Select value={year} onChange={(e) => setYear(Number(e.target.value))}>
              {[2026, 2025, 2024].map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </Select>
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Month</label>
            <input
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              placeholder="e.g. September"
              className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
            />
          </div>
        </div>

        <div
          className="flex cursor-pointer flex-col items-center gap-2 rounded-md border border-dashed border-border p-6 text-center hover:bg-secondary/50"
          onClick={() => inputRef.current?.click()}
          data-testid="dropzone-manual-upload"
        >
          <UploadCloud className="h-6 w-6 text-muted-foreground" />
          <p className="text-sm">{file ? file.name : "Click to choose an .xlsx or .csv file"}</p>
          <input
            ref={inputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            className="hidden"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
        </div>

        <Button onClick={handleUpload} disabled={!file || uploading} className="w-fit" data-testid="button-upload">
          {uploading ? "Uploading..." : "Upload & Validate"}
        </Button>

        {error && <p className="text-sm text-destructive">{error}</p>}

        {result && (
          <div className="flex flex-col gap-3 rounded-md border border-border p-4">
            <div className="flex items-center gap-2 text-sm">
              <span>Rows: {result.row_count}</span>
              <span>Valid: {result.valid_rows}</span>
              <span>Invalid: {result.invalid_rows}</span>
              <Badge tone={result.validation_status === "PASSED" ? "success" : result.validation_status === "FAILED" ? "destructive" : "warning"}>
                {result.validation_status}
              </Badge>
            </div>
            <Button
              onClick={handleCommit}
              disabled={committing || result.validation_status === "FAILED"}
              className="w-fit"
              data-testid="button-manual-import-database"
            >
              <DatabaseZap className="h-4 w-4" />
              {committing ? "Importing..." : "Import to Database"}
            </Button>
            {commitResult && <p className="text-sm">{commitResult}</p>}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

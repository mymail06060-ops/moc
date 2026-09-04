import { useEffect, useRef, useState } from "react";

export interface JobStatusResponse {
  job_id: string;
  status: string;
  progress?: number;
  message?: string;
  error_step?: string;
  error_message?: string;
  dataset?: string;
  year?: number;
  month?: string;
  dashboard_update_date?: string;
  filename?: string;
  row_count?: number;
  valid_rows?: number;
  invalid_rows?: number;
  warnings?: string[];
  validation_status?: string;
}

const TERMINAL_STATUSES = new Set(["READY", "COMPLETED", "FAILED"]);

/** Polls GET {baseUrl}/{jobId} every 1.5s until the job reaches a terminal status. Real backend state, no fake timers. */
export function useImportJobPolling(baseUrl: string, jobId: string | null) {
  const [status, setStatus] = useState<JobStatusResponse | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval>>();

  useEffect(() => {
    if (!jobId) {
      setStatus(null);
      return;
    }

    let cancelled = false;
    const poll = async () => {
      try {
        const res = await fetch(`${baseUrl}/${jobId}`);
        const data: JobStatusResponse = await res.json();
        if (!cancelled) setStatus(data);
        if (TERMINAL_STATUSES.has(data.status) && intervalRef.current) {
          clearInterval(intervalRef.current);
        }
      } catch {
        // transient network error while polling — next tick retries
      }
    };

    poll();
    intervalRef.current = setInterval(poll, 1500);
    return () => {
      cancelled = true;
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [baseUrl, jobId]);

  return status;
}

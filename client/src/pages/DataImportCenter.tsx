import { useState } from "react";
import { cn } from "@/lib/utils";
import { ElectronicImportPanel } from "@/components/import/ElectronicImportPanel";
import { ManualUploadPanel } from "@/components/import/ManualUploadPanel";

type Tab = "manual" | "electronic";

export default function DataImportCenter() {
  const [tab, setTab] = useState<Tab>("electronic");

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6 p-6 sm:p-10">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Data Import Center</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Bring PHC KPI data into the database — automatically from MOH Power BI, or from a file you already have.
        </p>
      </div>

      <div className="flex w-fit gap-1 rounded-md border border-border bg-muted/40 p-1">
        <TabButton active={tab === "manual"} onClick={() => setTab("manual")} testId="tab-manual-upload">
          Manual Upload
        </TabButton>
        <TabButton active={tab === "electronic"} onClick={() => setTab("electronic")} testId="tab-electronic-import">
          Electronic Import
        </TabButton>
      </div>

      {tab === "manual" ? <ManualUploadPanel /> : <ElectronicImportPanel />}
    </div>
  );
}

function TabButton({
  active,
  onClick,
  children,
  testId,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
  testId: string;
}) {
  return (
    <button
      onClick={onClick}
      data-testid={testId}
      className={cn(
        "rounded px-4 py-1.5 text-sm font-medium transition-colors",
        active ? "bg-background shadow-sm" : "text-muted-foreground hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}

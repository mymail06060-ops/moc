import { eq, and } from "drizzle-orm";
import { db } from "./db";
import { importAuditLog, dmPhcRecords, type ImportAuditLog, type InsertImportAuditLog } from "@shared/schema";
import type { ImportJobStatus } from "@shared/schema";

export const storage = {
  async createAuditLog(entry: InsertImportAuditLog): Promise<ImportAuditLog> {
    const [row] = await db.insert(importAuditLog).values(entry).returning();
    return row;
  },

  async updateAuditLog(id: string, patch: Partial<InsertImportAuditLog>): Promise<void> {
    await db.update(importAuditLog).set(patch).where(eq(importAuditLog.id, id));
  },

  async getAuditLog(id: string): Promise<ImportAuditLog | undefined> {
    const [row] = await db.select().from(importAuditLog).where(eq(importAuditLog.id, id));
    return row;
  },

  /** Has this exact dashboard version (dataset + year + month + dashboard_update_date) already been committed? */
  async findPreviousImport(
    dataset: string,
    reportYear: number,
    reportMonth: string,
    dashboardUpdateDate: string,
  ): Promise<ImportAuditLog | undefined> {
    const [row] = await db
      .select()
      .from(importAuditLog)
      .where(
        and(
          eq(importAuditLog.dataset, dataset),
          eq(importAuditLog.reportYear, reportYear),
          eq(importAuditLog.reportMonth, reportMonth),
          eq(importAuditLog.dashboardUpdateDate, dashboardUpdateDate),
          eq(importAuditLog.status, "COMPLETED" as ImportJobStatus),
        ),
      );
    return row;
  },

  async insertDmPhcRecords(
    importJobId: string,
    reportYear: number,
    reportMonth: string,
    facilityColumn: string,
    rows: Record<string, unknown>[],
  ): Promise<number> {
    return await db.transaction(async (tx) => {
      let inserted = 0;
      for (const row of rows) {
        const facilityName = String(row[facilityColumn] ?? "").trim();
        if (!facilityName) continue; // invalid rows are not imported
        await tx.insert(dmPhcRecords).values({
          importJobId,
          facilityName,
          reportYear,
          reportMonth,
          data: row,
        });
        inserted++;
      }
      return inserted;
    });
  },
};

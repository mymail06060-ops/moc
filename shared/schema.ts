import { sql } from "drizzle-orm";
import { pgTable, text, varchar, integer, timestamp, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Minimal users table (referenced by importedBy on the audit log).
export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  displayName: text("display_name"),
});

export const importJobStatusValues = [
  "STARTED",
  "AUTHENTICATING",
  "OPENING_REPORT",
  "SELECTING_DATASET",
  "SELECTING_YEAR",
  "SELECTING_MONTH",
  "READING_UPDATE_DATE",
  "EXPORTING",
  "DOWNLOADED",
  "VALIDATING",
  "READY",
  "IMPORTING",
  "COMPLETED",
  "FAILED",
] as const;

export type ImportJobStatus = (typeof importJobStatusValues)[number];

// Import audit log — one row per Electronic Import job (Power BI export -> staging -> validate -> commit).
export const importAuditLog = pgTable("import_audit_log", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  source: text("source").notNull().default("MOH Power BI"),
  dataset: text("dataset").notNull(),
  reportYear: integer("report_year").notNull(),
  reportMonth: text("report_month"),
  dashboardUpdateDate: text("dashboard_update_date"),
  sourceFilename: text("source_filename"),
  storedFilename: text("stored_filename"),
  startedAt: timestamp("started_at").notNull().defaultNow(),
  downloadedAt: timestamp("downloaded_at"),
  validatedAt: timestamp("validated_at"),
  importedAt: timestamp("imported_at"),
  rowCount: integer("row_count"),
  validRows: integer("valid_rows"),
  invalidRows: integer("invalid_rows"),
  warningCount: integer("warning_count"),
  status: text("status").notNull().$type<ImportJobStatus>().default("STARTED"),
  errorStep: text("error_step"),
  errorMessage: text("error_message"),
  importedBy: text("imported_by"),
  warnings: jsonb("warnings").$type<string[]>().default([]),
});

export const insertImportAuditLogSchema = createInsertSchema(importAuditLog).omit({
  id: true,
  startedAt: true,
});

export type ImportAuditLog = typeof importAuditLog.$inferSelect;
// Uses Drizzle's own inferred insert type (not the zod-derived one) so the
// `status` field keeps its narrow ImportJobStatus union instead of widening to `string`.
export type InsertImportAuditLog = typeof importAuditLog.$inferInsert;

// Landing table for committed Diabetes PHC KPI rows (extend per-dataset as new prefixes are added).
export const dmPhcRecords = pgTable("dm_phc_records", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  importJobId: varchar("import_job_id").notNull(),
  facilityName: text("facility_name").notNull(),
  reportYear: integer("report_year").notNull(),
  reportMonth: text("report_month").notNull(),
  data: jsonb("data").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type DmPhcRecord = typeof dmPhcRecords.$inferSelect;

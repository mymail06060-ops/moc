import type { Express } from "express";
import { createServer, type Server } from "http";
import electronicImportRouter from "./routes/electronicImport";
import manualImportRouter from "./routes/manualImport";

export async function registerRoutes(app: Express): Promise<Server> {
  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  app.use("/api/electronic-import", electronicImportRouter);
  app.use("/api/manual-import", manualImportRouter);

  return createServer(app);
}

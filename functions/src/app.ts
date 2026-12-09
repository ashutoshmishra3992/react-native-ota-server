import express, { type Express, type Request, type Response } from "express";
import cors from "cors";
import type { BackendDeps } from "./types";
import { createUpdatesRouter } from "./routes/updates";
import { createAppsRouter } from "./routes/apps";
import { createReleasesRouter } from "./routes/releases";
import { createApiKeysRouter } from "./routes/apiKeys";

export function createServerApp(deps: BackendDeps): Express {
  const app = express();
  app.use(cors({ origin: true }));
  app.use(express.json({ limit: "1mb" }));

  app.get("/api/v1/health", (_req: Request, res: Response) => {
    res.json({ ok: true, service: "airota-api", version: "2.0.0" });
  });

  app.use("/api/v1", createUpdatesRouter(deps));
  app.use("/api/v1", createAppsRouter(deps));
  app.use("/api/v1", createReleasesRouter(deps));
  app.use("/api/v1", createApiKeysRouter(deps));

  app.use((_req: Request, res: Response) => {
    res.status(404).json({ error: "Endpoint not found" });
  });

  return app;
}

import type { NextFunction, Response } from "express";
import type { AppModel } from "@shared/types";
import type { AuthenticatedRequest, BackendDeps } from "../types";

export function createRequireAppOwnership(deps: BackendDeps) {
  return async function requireAppOwnership(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    const appId = req.params.appId;
    if (!appId) {
      res.status(400).json({ error: "Missing appId parameter" });
      return;
    }

    try {
      const appDoc = await deps.db.collection("apps").doc(appId).get();
      if (!appDoc.exists) {
        res.status(404).json({ error: "Application not found" });
        return;
      }

      const data = appDoc.data() as Omit<AppModel, "id"> | undefined;
      if (!data || data.ownerId !== req.userId) {
        res.status(403).json({ error: "Access denied" });
        return;
      }

      req.appRecord = { id: appDoc.id, ...data };
      next();
    } catch {
      res.status(500).json({ error: "Failed to verify application ownership" });
    }
  };
}

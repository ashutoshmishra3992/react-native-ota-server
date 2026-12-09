import type { NextFunction, Response } from "express";
import type { AuthenticatedRequest, BackendDeps } from "../types";
import { hashApiKey } from "../utils/crypto";

export function createAuthMiddleware(deps: BackendDeps) {
  return async function requireAuth(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    const rawHeader =
      req.headers.authorization ||
      (typeof req.headers["x-api-key"] === "string" ? req.headers["x-api-key"] : undefined);

    if (!rawHeader) {
      res.status(401).json({ error: "Missing Authorization header or X-API-Key" });
      return;
    }

    const token = rawHeader.startsWith("Bearer ") ? rawHeader.slice(7).trim() : rawHeader.trim();
    if (!token) {
      res.status(401).json({ error: "Empty authentication token" });
      return;
    }

    try {
      if (token.startsWith("ota_live_sec_")) {
        const keyHash = hashApiKey(token);
        const keyDoc = await deps.db.collection("api_keys").doc(keyHash).get();
        if (!keyDoc.exists) {
          res.status(401).json({ error: "Invalid API key" });
          return;
        }
        const keyData = keyDoc.data();
        if (!keyData || keyData.status !== "active" || typeof keyData.userId !== "string") {
          res.status(401).json({ error: "API key has been revoked or is invalid" });
          return;
        }
        req.userId = keyData.userId;
        // Best-effort lastUsedAt update without blocking the API request
        void keyDoc.ref.update({ lastUsedAt: Date.now() }).catch(() => undefined);
        next();
        return;
      }

      const decoded = await deps.auth.verifyIdToken(token);
      req.userId = decoded.uid;
      next();
    } catch {
      res.status(401).json({ error: "Invalid or expired authentication credentials" });
    }
  };
}

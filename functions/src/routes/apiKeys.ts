import { Router, type Response } from "express";
import type { CreateApiKeyResponse, UserApiKey } from "@shared/types";
import { createApiKeySchema } from "@shared/schemas";
import type { AuthenticatedRequest, BackendDeps } from "../types";
import { createAuthMiddleware } from "../middleware/auth";
import { parseWithSchema } from "../middleware/validate";
import { generateKey, hashApiKey } from "../utils/crypto";

export function createApiKeysRouter(deps: BackendDeps): Router {
  const router = Router();
  const requireAuth = createAuthMiddleware(deps);

  router.get("/api-keys", requireAuth, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const snapshot = await deps.db
        .collection("api_keys")
        .where("userId", "==", req.userId)
        .get();

      const keys = snapshot.docs
        .map((d) => ({ id: d.id, ...d.data() }) as UserApiKey)
        .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

      res.json({ keys });
    } catch {
      res.status(500).json({ error: "Failed to fetch API keys" });
    }
  });

  router.post("/api-keys", requireAuth, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const parsed = parseWithSchema(createApiKeySchema, req.body);
    if (!parsed.ok) {
      res.status(400).json({ error: parsed.error, issues: parsed.issues });
      return;
    }

    const secretKey = generateKey("ota_live_sec");
    const keyHash = hashApiKey(secretKey);
    const keyPrefix = secretKey.slice(0, 20);
    const now = Date.now();

    const keyRecord: UserApiKey = {
      id: keyHash,
      name: parsed.data.name,
      keyPrefix,
      userId: req.userId!,
      status: "active",
      createdAt: now,
    };

    try {
      await deps.db.collection("api_keys").doc(keyHash).set({
        name: keyRecord.name,
        keyPrefix: keyRecord.keyPrefix,
        keyHash,
        userId: keyRecord.userId,
        status: keyRecord.status,
        createdAt: keyRecord.createdAt,
      });

      const response: CreateApiKeyResponse = { keyRecord, secretKey };
      res.status(201).json(response);
    } catch {
      res.status(500).json({ error: "Failed to generate API key" });
    }
  });

  router.delete(
    "/api-keys/:keyId",
    requireAuth,
    async (req: AuthenticatedRequest, res: Response): Promise<void> => {
      const keyId = req.params.keyId;
      if (!keyId) {
        res.status(400).json({ error: "Missing keyId parameter" });
        return;
      }

      try {
        const keyRef = deps.db.collection("api_keys").doc(keyId);
        const keyDoc = await keyRef.get();
        if (!keyDoc.exists) {
          res.status(404).json({ error: "API key not found" });
          return;
        }

        const data = keyDoc.data();
        if (!data || data.userId !== req.userId) {
          res.status(403).json({ error: "Access denied" });
          return;
        }

        await keyRef.update({ status: "revoked" });
        res.json({ success: true });
      } catch {
        res.status(500).json({ error: "Failed to revoke API key" });
      }
    }
  );

  return router;
}

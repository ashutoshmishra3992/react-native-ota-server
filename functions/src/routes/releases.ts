import { Router, type Response } from "express";
import type { PresignedUploadResponse, ReleaseModel } from "@shared/types";
import { createReleaseSchema, presignUploadSchema, updateReleaseSchema } from "@shared/schemas";
import { getAllowedReleasePlatforms } from "@shared/versioning";
import type { AuthenticatedRequest, BackendDeps } from "../types";
import { createAuthMiddleware } from "../middleware/auth";
import { createRequireAppOwnership } from "../middleware/ownership";
import { parseWithSchema } from "../middleware/validate";

export function createReleasesRouter(deps: BackendDeps): Router {
  const router = Router();
  const requireAuth = createAuthMiddleware(deps);
  const requireOwnership = createRequireAppOwnership(deps);

  router.get(
    "/apps/:appId/releases",
    requireAuth,
    requireOwnership,
    async (req: AuthenticatedRequest, res: Response): Promise<void> => {
      try {
        const appId = req.appRecord!.id;
        const environmentId =
          typeof req.query.environmentId === "string" ? req.query.environmentId : undefined;
        const platform =
          typeof req.query.platform === "string" ? req.query.platform : undefined;

        let query = deps.db.collection("releases").where("appId", "==", appId);
        if (environmentId) {
          query = query.where("environmentId", "==", environmentId);
        }
        if (platform) {
          query = query.where("platform", "==", platform);
        }

        const snapshot = await query.get();
        const releases = snapshot.docs
          .map((d) => ({ id: d.id, ...d.data() }) as ReleaseModel)
          .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

        res.json({ releases });
      } catch {
        res.status(500).json({ error: "Failed to fetch releases" });
      }
    }
  );

  router.post(
    "/apps/:appId/uploads/presign",
    requireAuth,
    requireOwnership,
    async (req: AuthenticatedRequest, res: Response): Promise<void> => {
      const parsed = parseWithSchema(presignUploadSchema, req.body);
      if (!parsed.ok) {
        res.status(400).json({ error: parsed.error, issues: parsed.issues });
        return;
      }

      if (!deps.bucket) {
        res.status(503).json({ error: "Cloud Storage bucket is not configured" });
        return;
      }

      const appId = req.appRecord!.id;
      const releaseId = `rel_${appId}_${Date.now().toString(36)}`;
      const safeFileName = parsed.data.fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
      const storagePath = `bundles/${appId}/${releaseId}/${safeFileName}`;
      const expiresAt = Date.now() + 15 * 60 * 1000;

      try {
        const [uploadUrl] = await deps.bucket.file(storagePath).getSignedUrl({
          version: "v4",
          action: "write",
          expires: expiresAt,
          contentType: parsed.data.contentType,
        });

        const publicUrl = `https://storage.googleapis.com/${deps.bucket.name}/${storagePath}`;
        const response: PresignedUploadResponse = {
          releaseId,
          storagePath,
          uploadUrl,
          publicUrl,
          expiresAt,
        };
        res.status(201).json(response);
      } catch {
        res.status(500).json({ error: "Failed to generate signed upload URL" });
      }
    }
  );

  router.post(
    "/apps/:appId/releases",
    requireAuth,
    requireOwnership,
    async (req: AuthenticatedRequest, res: Response): Promise<void> => {
      const parsed = parseWithSchema(createReleaseSchema, req.body);
      if (!parsed.ok) {
        res.status(400).json({ error: parsed.error, issues: parsed.issues });
        return;
      }

      const appRecord = req.appRecord!;
      const data = parsed.data;

      const envExists = (appRecord.environments || []).some((e) => e.id === data.environmentId);
      if (!envExists) {
        res.status(400).json({ error: `Environment "${data.environmentId}" does not exist on this app` });
        return;
      }

      const allowedPlatforms = getAllowedReleasePlatforms(appRecord.platforms || []);
      if (!allowedPlatforms.includes(data.platform)) {
        res.status(400).json({
          error: `Platform "${data.platform}" is not enabled for this application (allowed: ${allowedPlatforms.join(", ")})`,
        });
        return;
      }

      try {
        const releaseRef = deps.db.collection("releases").doc();
        const now = Date.now();
        const newRelease: Omit<ReleaseModel, "id"> = {
          appId: appRecord.id,
          ownerId: appRecord.ownerId,
          environmentId: data.environmentId,
          platform: data.platform,
          targetAppVersion: data.targetAppVersion,
          releaseNotes: data.releaseNotes,
          isMandatory: data.isMandatory,
          rolloutPercentage: data.rolloutPercentage,
          status: "active",
          bundleFileName: data.bundleFileName,
          bundleUrl: data.bundleUrl,
          ...(data.bundleStoragePath ? { bundleStoragePath: data.bundleStoragePath } : {}),
          bundleHash: data.bundleHash,
          bundleSize: data.bundleSize,
          stats: { downloads: 0, applied: 0, rollbacks: 0 },
          downloadCount: 0,
          createdBy: req.userId!,
          createdAt: now,
        };

        await releaseRef.set(newRelease);
        res.status(201).json({ id: releaseRef.id, ...newRelease });
      } catch {
        res.status(500).json({ error: "Failed to create release" });
      }
    }
  );

  router.patch(
    "/apps/:appId/releases/:releaseId",
    requireAuth,
    requireOwnership,
    async (req: AuthenticatedRequest, res: Response): Promise<void> => {
      const parsed = parseWithSchema(updateReleaseSchema, req.body);
      if (!parsed.ok) {
        res.status(400).json({ error: parsed.error, issues: parsed.issues });
        return;
      }

      const appId = req.appRecord!.id;
      const releaseId = req.params.releaseId;
      if (!releaseId) {
        res.status(400).json({ error: "Missing releaseId parameter" });
        return;
      }

      try {
        const releaseRef = deps.db.collection("releases").doc(releaseId);
        const releaseDoc = await releaseRef.get();
        if (!releaseDoc.exists) {
          res.status(404).json({ error: "Release not found" });
          return;
        }

        const existing = releaseDoc.data() as ReleaseModel;
        if (existing.appId !== appId || existing.ownerId !== req.userId) {
          res.status(403).json({ error: "Access denied for this release" });
          return;
        }

        const updates = {
          ...parsed.data,
          updatedAt: Date.now(),
        };

        await releaseRef.update(updates);
        res.json({ success: true, updated: updates });
      } catch {
        res.status(500).json({ error: "Failed to update release" });
      }
    }
  );

  router.post(
    "/apps/:appId/releases/:releaseId/rollback",
    requireAuth,
    requireOwnership,
    async (req: AuthenticatedRequest, res: Response): Promise<void> => {
      const appId = req.appRecord!.id;
      const releaseId = req.params.releaseId;
      if (!releaseId) {
        res.status(400).json({ error: "Missing releaseId parameter" });
        return;
      }

      try {
        const result = await deps.db.runTransaction(async (tx) => {
          const currentRef = deps.db.collection("releases").doc(releaseId);
          const currentDoc = await tx.get(currentRef);

          if (!currentDoc.exists) {
            return { status: 404 as const, error: "Release not found" };
          }

          const currentData = currentDoc.data() as ReleaseModel;
          if (currentData.appId !== appId || currentData.ownerId !== req.userId) {
            return { status: 403 as const, error: "Access denied for this release" };
          }

          const prevQuery = deps.db
            .collection("releases")
            .where("appId", "==", appId)
            .where("environmentId", "==", currentData.environmentId)
            .where("platform", "==", currentData.platform);

          const prevSnap = await tx.get(prevQuery);
          const candidates = prevSnap.docs
            .map((d) => ({ id: d.id, ...d.data() }) as ReleaseModel)
            .filter(
              (r) =>
                r.id !== releaseId &&
                (r.createdAt || 0) < (currentData.createdAt || 0)
            )
            .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

          const now = Date.now();
          tx.update(currentRef, {
            status: "rolled_back",
            updatedAt: now,
          });

          let reactivatedId: string | null = null;
          const previous = candidates[0];
          if (previous) {
            tx.update(deps.db.collection("releases").doc(previous.id), {
              status: "active",
              updatedAt: now,
            });
            reactivatedId = previous.id;
          }

          return {
            status: 200 as const,
            reactivatedId,
          };
        });

        if (result.status !== 200) {
          res.status(result.status).json({ error: result.error });
          return;
        }

        res.json({
          success: true,
          rolledBackReleaseId: releaseId,
          reactivatedReleaseId: result.reactivatedId,
          message: result.reactivatedId
            ? `Rolled back ${releaseId} and reactivated previous release ${result.reactivatedId}`
            : `Release ${releaseId} rolled back; no prior release found for this platform`,
        });
      } catch {
        res.status(500).json({ error: "Failed to execute rollback" });
      }
    }
  );

  return router;
}

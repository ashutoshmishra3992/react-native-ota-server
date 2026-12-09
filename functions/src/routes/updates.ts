import { Router, type Request, type Response } from "express";
import type { DeploymentKeyRecord, ReleaseModel, UpdateCheckResponse } from "@shared/types";
import { telemetryReportSchema, updateCheckQuerySchema } from "@shared/schemas";
import { matchesAppVersion } from "@shared/versioning";
import type { BackendDeps } from "../types";
import { parseWithSchema } from "../middleware/validate";
import { getRolloutBucket } from "../utils/crypto";

export function createUpdatesRouter(deps: BackendDeps): Router {
  const router = Router();

  router.get("/updates/check", async (req: Request, res: Response): Promise<void> => {
    res.setHeader("Cache-Control", "no-store");

    const parsed = parseWithSchema(updateCheckQuerySchema, {
      deploymentKey: req.query.deploymentKey,
      appVersion: req.query.appVersion,
      platform: typeof req.query.platform === "string" ? req.query.platform.toLowerCase() : undefined,
      currentHash: typeof req.query.currentHash === "string" ? req.query.currentHash : undefined,
      deviceId: typeof req.query.deviceId === "string" ? req.query.deviceId : undefined,
    });

    if (!parsed.ok) {
      res.status(400).json({ error: parsed.error, issues: parsed.issues });
      return;
    }

    const { deploymentKey, appVersion, platform, currentHash, deviceId } = parsed.data;

    try {
      // O(1) lookup via indexed deployment_keys collection
      const keyDoc = await deps.db.collection("deployment_keys").doc(deploymentKey).get();
      if (!keyDoc.exists) {
        res.status(404).json({ error: "No matching environment found for provided deploymentKey" });
        return;
      }

      const keyRecord = keyDoc.data() as DeploymentKeyRecord;

      const releasesSnap = await deps.db
        .collection("releases")
        .where("appId", "==", keyRecord.appId)
        .where("environmentId", "==", keyRecord.environmentId)
        .where("status", "==", "active")
        .get();

      if (releasesSnap.empty) {
        const body: UpdateCheckResponse = {
          isAvailable: false,
          message: "No active releases for this environment",
          diagnostics: {
            appId: keyRecord.appId,
            environmentId: keyRecord.environmentId,
          },
        };
        res.json(body);
        return;
      }

      const candidates = releasesSnap.docs
        .map((doc) => ({ id: doc.id, ...doc.data() }) as ReleaseModel)
        .filter((rel) => {
          const platformMatch = rel.platform === "universal" || rel.platform === platform;
          if (!platformMatch) return false;
          return matchesAppVersion(appVersion, rel.targetAppVersion);
        })
        .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

      const latest = candidates[0];
      if (!latest) {
        const body: UpdateCheckResponse = {
          isAvailable: false,
          message: `No compatible updates for app version ${appVersion}`,
          diagnostics: {
            appId: keyRecord.appId,
            environmentId: keyRecord.environmentId,
          },
        };
        res.json(body);
        return;
      }

      const rolloutPercentage = latest.rolloutPercentage ?? 100;
      const rolloutBucket = getRolloutBucket(deviceId, latest.id);

      if (rolloutPercentage < 100 && rolloutBucket >= rolloutPercentage) {
        const body: UpdateCheckResponse = {
          isAvailable: false,
          message: "Update is in staged rollout; device not in cohort",
          diagnostics: {
            appId: keyRecord.appId,
            environmentId: keyRecord.environmentId,
            rolloutBucket,
            rolloutPercentage,
            matchedVersion: latest.targetAppVersion,
          },
        };
        res.json(body);
        return;
      }

      if (currentHash && latest.bundleHash.toLowerCase() === currentHash.toLowerCase()) {
        const body: UpdateCheckResponse = {
          isAvailable: false,
          message: "Client already has latest bundle installed",
          diagnostics: {
            appId: keyRecord.appId,
            environmentId: keyRecord.environmentId,
            rolloutBucket,
            rolloutPercentage,
            matchedVersion: latest.targetAppVersion,
          },
        };
        res.json(body);
        return;
      }

      const responseBody: UpdateCheckResponse = {
        isAvailable: true,
        updateId: latest.id,
        downloadUrl: latest.bundleUrl,
        bundleHash: latest.bundleHash,
        bundleSize: latest.bundleSize,
        isMandatory: Boolean(latest.isMandatory),
        targetAppVersion: latest.targetAppVersion,
        releaseNotes: latest.releaseNotes || "",
        fileName: latest.bundleFileName || "bundle.zip",
        createdAt: latest.createdAt,
        diagnostics: {
          appId: keyRecord.appId,
          environmentId: keyRecord.environmentId,
          rolloutBucket,
          rolloutPercentage,
          matchedVersion: latest.targetAppVersion,
        },
      };

      res.json(responseBody);
    } catch {
      res.status(500).json({ error: "Failed to evaluate update check" });
    }
  });

  router.post("/updates/report", async (req: Request, res: Response): Promise<void> => {
    const parsed = parseWithSchema(telemetryReportSchema, req.body);
    if (!parsed.ok) {
      res.status(400).json({ error: parsed.error, issues: parsed.issues });
      return;
    }

    const { releaseId, event, platform, deviceId, appVersion, errorMessage } = parsed.data;

    try {
      const releaseRef = deps.db.collection("releases").doc(releaseId);
      const releaseDoc = await releaseRef.get();
      if (!releaseDoc.exists) {
        res.status(404).json({ error: "Referenced releaseId does not exist" });
        return;
      }

      const releaseData = releaseDoc.data() as ReleaseModel;
      const now = Date.now();

      await deps.db.collection("analytics_events").doc().set({
        releaseId,
        appId: releaseData.appId,
        ownerId: releaseData.ownerId,
        event,
        platform,
        deviceId,
        ...(appVersion ? { appVersion } : {}),
        ...(errorMessage ? { errorMessage } : {}),
        timestamp: now,
      });

      if (event === "download_success") {
        await releaseRef.update({
          "stats.downloads": deps.fieldValueIncrement(1),
          downloadCount: deps.fieldValueIncrement(1),
        });
      } else if (event === "applied") {
        await releaseRef.update({
          "stats.applied": deps.fieldValueIncrement(1),
        });
      } else if (event === "failed_rollback") {
        await releaseRef.update({
          "stats.rollbacks": deps.fieldValueIncrement(1),
        });
      }

      res.json({ success: true, recordedAt: now });
    } catch {
      res.status(500).json({ error: "Failed to record telemetry" });
    }
  });

  return router;
}

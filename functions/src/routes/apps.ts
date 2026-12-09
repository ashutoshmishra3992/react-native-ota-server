import { Router, type Response } from "express";
import type { AppEnvironment, AppModel } from "@shared/types";
import { createAppSchema, environmentInputSchema, updateAppSchema } from "@shared/schemas";
import { computePackageName, slugifyEnvironmentId } from "@shared/versioning";
import type { AuthenticatedRequest, BackendDeps } from "../types";
import { createAuthMiddleware } from "../middleware/auth";
import { createRequireAppOwnership } from "../middleware/ownership";
import { parseWithSchema } from "../middleware/validate";
import { generateKey } from "../utils/crypto";

export function createAppsRouter(deps: BackendDeps): Router {
  const router = Router();
  const requireAuth = createAuthMiddleware(deps);
  const requireOwnership = createRequireAppOwnership(deps);

  router.get("/apps", requireAuth, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const snapshot = await deps.db
        .collection("apps")
        .where("ownerId", "==", req.userId)
        .get();
      const apps = snapshot.docs
        .map((d) => ({ id: d.id, ...d.data() }) as AppModel)
        .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      res.json({ apps });
    } catch {
      res.status(500).json({ error: "Failed to fetch applications" });
    }
  });

  router.post("/apps", requireAuth, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const parsed = parseWithSchema(createAppSchema, req.body);
    if (!parsed.ok) {
      res.status(400).json({ error: parsed.error, issues: parsed.issues });
      return;
    }

    const { name, basePackageName, platforms, environments } = parsed.data;
    const ownerId = req.userId!;
    const now = Date.now();

    const rawEnvs =
      environments && environments.length > 0
        ? environments
        : [
            { id: "development", name: "Development", suffix: ".development" },
            { id: "staging", name: "Staging", suffix: ".staging" },
            { id: "production", name: "Production", suffix: "" },
          ];

    const seenEnvIds = new Set<string>();
    const configuredEnvs: AppEnvironment[] = rawEnvs.map((env) => {
      let envId = env.id ? slugifyEnvironmentId(env.id) : slugifyEnvironmentId(env.name);
      while (seenEnvIds.has(envId)) {
        envId = `${envId}-2`;
      }
      seenEnvIds.add(envId);

      return {
        id: envId,
        name: env.name,
        suffix: env.suffix,
        computedPackageName: computePackageName(basePackageName, env.suffix),
        deploymentKey: generateKey(`dep_${envId}`),
      };
    });

    try {
      const appRef = deps.db.collection("apps").doc();
      const newApp: Omit<AppModel, "id"> = {
        name,
        basePackageName,
        platforms,
        environments: configuredEnvs,
        ownerId,
        createdAt: now,
        updatedAt: now,
      };

      const batch = deps.db.batch();
      batch.set(appRef, newApp);
      for (const env of configuredEnvs) {
        batch.set(deps.db.collection("deployment_keys").doc(env.deploymentKey), {
          appId: appRef.id,
          environmentId: env.id,
          ownerId,
          createdAt: now,
        });
      }
      await batch.commit();

      res.status(201).json({ id: appRef.id, ...newApp });
    } catch {
      res.status(500).json({ error: "Failed to create application" });
    }
  });

  router.get(
    "/apps/:appId",
    requireAuth,
    requireOwnership,
    async (req: AuthenticatedRequest, res: Response): Promise<void> => {
      res.json(req.appRecord);
    }
  );

  router.patch(
    "/apps/:appId",
    requireAuth,
    requireOwnership,
    async (req: AuthenticatedRequest, res: Response): Promise<void> => {
      const parsed = parseWithSchema(updateAppSchema, req.body);
      if (!parsed.ok) {
        res.status(400).json({ error: parsed.error, issues: parsed.issues });
        return;
      }

      const appId = req.appRecord!.id;
      const updates: Partial<AppModel> = {
        updatedAt: Date.now(),
        ...(parsed.data.name ? { name: parsed.data.name } : {}),
        ...(parsed.data.platforms ? { platforms: parsed.data.platforms } : {}),
      };

      try {
        await deps.db.collection("apps").doc(appId).update(updates);
        res.json({ ...req.appRecord, ...updates });
      } catch {
        res.status(500).json({ error: "Failed to update application" });
      }
    }
  );

  router.delete(
    "/apps/:appId",
    requireAuth,
    requireOwnership,
    async (req: AuthenticatedRequest, res: Response): Promise<void> => {
      const appRecord = req.appRecord!;
      try {
        const batch = deps.db.batch();
        batch.delete(deps.db.collection("apps").doc(appRecord.id));
        for (const env of appRecord.environments || []) {
          batch.delete(deps.db.collection("deployment_keys").doc(env.deploymentKey));
        }
        await batch.commit();
        res.json({ success: true, message: "Application deleted" });
      } catch {
        res.status(500).json({ error: "Failed to delete application" });
      }
    }
  );

  router.post(
    "/apps/:appId/environments",
    requireAuth,
    requireOwnership,
    async (req: AuthenticatedRequest, res: Response): Promise<void> => {
      const parsed = parseWithSchema(environmentInputSchema, req.body);
      if (!parsed.ok) {
        res.status(400).json({ error: parsed.error, issues: parsed.issues });
        return;
      }

      const appRecord = req.appRecord!;
      const envId = parsed.data.id
        ? slugifyEnvironmentId(parsed.data.id)
        : slugifyEnvironmentId(parsed.data.name);

      const existing = (appRecord.environments || []).find((e) => e.id === envId);
      if (existing) {
        res.status(409).json({ error: `Environment "${envId}" already exists` });
        return;
      }

      const now = Date.now();
      const newEnv: AppEnvironment = {
        id: envId,
        name: parsed.data.name,
        suffix: parsed.data.suffix,
        computedPackageName: computePackageName(appRecord.basePackageName, parsed.data.suffix),
        deploymentKey: generateKey(`dep_${envId}`),
      };

      const updatedEnvs = [...(appRecord.environments || []), newEnv];

      try {
        const batch = deps.db.batch();
        batch.update(deps.db.collection("apps").doc(appRecord.id), {
          environments: updatedEnvs,
          updatedAt: now,
        });
        batch.set(deps.db.collection("deployment_keys").doc(newEnv.deploymentKey), {
          appId: appRecord.id,
          environmentId: newEnv.id,
          ownerId: appRecord.ownerId,
          createdAt: now,
        });
        await batch.commit();

        res.status(201).json({ environment: newEnv });
      } catch {
        res.status(500).json({ error: "Failed to add environment" });
      }
    }
  );

  router.post(
    "/apps/:appId/environments/:envId/rotate-key",
    requireAuth,
    requireOwnership,
    async (req: AuthenticatedRequest, res: Response): Promise<void> => {
      const appRecord = req.appRecord!;
      const envId = req.params.envId;
      const targetEnv = (appRecord.environments || []).find((e) => e.id === envId);

      if (!targetEnv) {
        res.status(404).json({ error: "Environment not found" });
        return;
      }

      const now = Date.now();
      const oldKey = targetEnv.deploymentKey;
      const newKey = generateKey(`dep_${targetEnv.id}`);
      const updatedEnv: AppEnvironment = { ...targetEnv, deploymentKey: newKey };
      const updatedEnvs = appRecord.environments.map((e) => (e.id === envId ? updatedEnv : e));

      try {
        const batch = deps.db.batch();
        batch.update(deps.db.collection("apps").doc(appRecord.id), {
          environments: updatedEnvs,
          updatedAt: now,
        });
        batch.delete(deps.db.collection("deployment_keys").doc(oldKey));
        batch.set(deps.db.collection("deployment_keys").doc(newKey), {
          appId: appRecord.id,
          environmentId: updatedEnv.id,
          ownerId: appRecord.ownerId,
          createdAt: now,
        });
        await batch.commit();

        res.json({ environment: updatedEnv });
      } catch {
        res.status(500).json({ error: "Failed to rotate deployment key" });
      }
    }
  );

  router.delete(
    "/apps/:appId/environments/:envId",
    requireAuth,
    requireOwnership,
    async (req: AuthenticatedRequest, res: Response): Promise<void> => {
      const appRecord = req.appRecord!;
      const envId = req.params.envId;
      const targetEnv = (appRecord.environments || []).find((e) => e.id === envId);

      if (!targetEnv) {
        res.status(404).json({ error: "Environment not found" });
        return;
      }

      if (appRecord.environments.length <= 1) {
        res.status(400).json({ error: "Cannot delete the last environment of an application" });
        return;
      }

      const updatedEnvs = appRecord.environments.filter((e) => e.id !== envId);

      try {
        const batch = deps.db.batch();
        batch.update(deps.db.collection("apps").doc(appRecord.id), {
          environments: updatedEnvs,
          updatedAt: Date.now(),
        });
        batch.delete(deps.db.collection("deployment_keys").doc(targetEnv.deploymentKey));
        await batch.commit();

        res.json({ success: true });
      } catch {
        res.status(500).json({ error: "Failed to delete environment" });
      }
    }
  );

  return router;
}

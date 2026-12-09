import type { AppEnvironment, AppModel, TargetPlatform } from '@shared/types';
import { computePackageName, slugifyEnvironmentId } from '@shared/versioning';
import { isFirebaseConfigured } from '../config/firebase';
import { apiRequest } from './apiClient';
import { getSandboxApps, saveSandboxApps } from './sandboxStore';
import { generateRandomKey } from '../utils/hash';

export interface CreateAppInput {
  name: string;
  basePackageName: string;
  platforms: TargetPlatform[];
  environments?: {
    name: string;
    suffix: string;
  }[];
}

export async function fetchApps(userId: string): Promise<AppModel[]> {
  if (!userId) return [];

  if (isFirebaseConfigured) {
    const data = await apiRequest<{ apps: AppModel[] }>('/api/v1/apps');
    return data.apps;
  }

  return getSandboxApps()
    .filter((a) => a.ownerId === userId)
    .sort((a, b) => b.createdAt - a.createdAt);
}

export async function fetchAppById(appId: string, userId: string): Promise<AppModel | null> {
  if (!userId || !appId) return null;

  if (isFirebaseConfigured) {
    try {
      return await apiRequest<AppModel>(`/api/v1/apps/${encodeURIComponent(appId)}`);
    } catch {
      return null;
    }
  }

  return getSandboxApps().find((a) => a.id === appId && a.ownerId === userId) ?? null;
}

export async function createApp(input: CreateAppInput, userId: string): Promise<AppModel> {
  if (!userId) throw new Error('Authentication required to create applications.');

  if (isFirebaseConfigured) {
    return apiRequest<AppModel>('/api/v1/apps', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  const now = Date.now();
  const cleanBase = input.basePackageName.trim().toLowerCase();
  const rawEnvs =
    input.environments && input.environments.length > 0
      ? input.environments
      : [
          { name: 'Development', suffix: '.development' },
          { name: 'Staging', suffix: '.staging' },
          { name: 'Production', suffix: '' },
        ];

  const environments: AppEnvironment[] = rawEnvs.map((env) => {
    const envId = slugifyEnvironmentId(env.name);
    const suffix = env.suffix.trim().toLowerCase();
    return {
      id: envId,
      name: env.name.trim(),
      suffix,
      computedPackageName: computePackageName(cleanBase, suffix),
      deploymentKey: generateRandomKey(`dep_${envId}`),
    };
  });

  const newApp: AppModel = {
    id: `app_${slugifyEnvironmentId(input.name)}_${now.toString(36)}`,
    name: input.name.trim(),
    basePackageName: cleanBase,
    platforms: input.platforms,
    environments,
    ownerId: userId,
    createdAt: now,
    updatedAt: now,
  };

  saveSandboxApps([newApp, ...getSandboxApps()]);
  return newApp;
}

export async function deleteApp(appId: string, userId: string): Promise<void> {
  if (!userId) throw new Error('Authentication required.');

  if (isFirebaseConfigured) {
    await apiRequest<{ success: boolean }>(`/api/v1/apps/${encodeURIComponent(appId)}`, {
      method: 'DELETE',
    });
    return;
  }

  saveSandboxApps(
    getSandboxApps().filter((a) => !(a.id === appId && a.ownerId === userId))
  );
}

export async function addEnvironment(
  appId: string,
  name: string,
  suffix: string,
  userId: string
): Promise<AppEnvironment> {
  if (!userId) throw new Error('Authentication required.');

  if (isFirebaseConfigured) {
    const res = await apiRequest<{ environment: AppEnvironment }>(
      `/api/v1/apps/${encodeURIComponent(appId)}/environments`,
      {
        method: 'POST',
        body: JSON.stringify({ name, suffix }),
      }
    );
    return res.environment;
  }

  const apps = getSandboxApps();
  const app = apps.find((a) => a.id === appId && a.ownerId === userId);
  if (!app) throw new Error('Application not found');

  const envId = slugifyEnvironmentId(name);
  if (app.environments.some((e) => e.id === envId)) {
    throw new Error(`Environment "${envId}" already exists`);
  }

  const cleanSuffix = suffix.trim().toLowerCase();
  const newEnv: AppEnvironment = {
    id: envId,
    name: name.trim(),
    suffix: cleanSuffix,
    computedPackageName: computePackageName(app.basePackageName, cleanSuffix),
    deploymentKey: generateRandomKey(`dep_${envId}`),
  };

  app.environments = [...app.environments, newEnv];
  app.updatedAt = Date.now();
  saveSandboxApps(apps);
  return newEnv;
}

export async function rotateEnvironmentKey(
  appId: string,
  envId: string,
  userId: string
): Promise<AppEnvironment> {
  if (!userId) throw new Error('Authentication required.');

  if (isFirebaseConfigured) {
    const res = await apiRequest<{ environment: AppEnvironment }>(
      `/api/v1/apps/${encodeURIComponent(appId)}/environments/${encodeURIComponent(envId)}/rotate-key`,
      { method: 'POST' }
    );
    return res.environment;
  }

  const apps = getSandboxApps();
  const app = apps.find((a) => a.id === appId && a.ownerId === userId);
  if (!app) throw new Error('Application not found');

  const target = app.environments.find((e) => e.id === envId);
  if (!target) throw new Error('Environment not found');

  const rotated: AppEnvironment = {
    ...target,
    deploymentKey: generateRandomKey(`dep_${target.id}`),
  };
  app.environments = app.environments.map((e) => (e.id === envId ? rotated : e));
  app.updatedAt = Date.now();
  saveSandboxApps(apps);
  return rotated;
}

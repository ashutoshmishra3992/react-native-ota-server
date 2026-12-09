import { collection, getDocs, query, where } from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import type { ReleaseModel, TargetPlatform } from '@shared/types';
import { db, isFirebaseConfigured, storage } from '../config/firebase';
import { apiRequest } from './apiClient';
import { getSandboxReleases, saveSandboxReleases } from './sandboxStore';
import { computeFileHash } from '../utils/hash';

export async function fetchReleases(
  userId: string,
  appId?: string,
  environmentId?: string
): Promise<ReleaseModel[]> {
  if (!userId) return [];

  if (isFirebaseConfigured) {
    if (appId) {
      const params = new URLSearchParams();
      if (environmentId) params.set('environmentId', environmentId);
      const qs = params.toString() ? `?${params.toString()}` : '';
      const data = await apiRequest<{ releases: ReleaseModel[] }>(
        `/api/v1/apps/${encodeURIComponent(appId)}/releases${qs}`
      );
      return data.releases;
    }

    if (!db) return [];
    const constraints = [where('ownerId', '==', userId)];
    if (environmentId) {
      constraints.push(where('environmentId', '==', environmentId));
    }
    const snap = await getDocs(query(collection(db, 'releases'), ...constraints));
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() }) as ReleaseModel)
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  }

  let list = getSandboxReleases().filter((r) => r.ownerId === userId);
  if (appId) list = list.filter((r) => r.appId === appId);
  if (environmentId) list = list.filter((r) => r.environmentId === environmentId);
  return list.sort((a, b) => b.createdAt - a.createdAt);
}

export interface CreateReleaseInput {
  appId: string;
  environmentId: string;
  platform: TargetPlatform;
  targetAppVersion: string;
  releaseNotes: string;
  isMandatory: boolean;
  rolloutPercentage: number;
  file: File;
}

export async function createRelease(
  input: CreateReleaseInput,
  userId: string,
  onProgress?: (progress: number) => void
): Promise<ReleaseModel> {
  if (!userId) throw new Error('Authentication required to push releases.');

  onProgress?.(15);
  const bundleHash = await computeFileHash(input.file);
  onProgress?.(40);

  if (isFirebaseConfigured) {
    if (!storage) {
      throw new Error('Firebase Storage is not initialized.');
    }

    const releaseKey = `rel_${input.appId}_${Date.now().toString(36)}`;
    const safeName = input.file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const storagePath = `bundles/${input.appId}/${releaseKey}/${safeName}`;
    const storageRef = ref(storage, storagePath);

    await uploadBytes(storageRef, input.file);
    onProgress?.(80);
    const bundleUrl = await getDownloadURL(storageRef);

    const created = await apiRequest<ReleaseModel>(
      `/api/v1/apps/${encodeURIComponent(input.appId)}/releases`,
      {
        method: 'POST',
        body: JSON.stringify({
          environmentId: input.environmentId,
          platform: input.platform,
          targetAppVersion: input.targetAppVersion.trim(),
          releaseNotes: input.releaseNotes.trim(),
          isMandatory: input.isMandatory,
          rolloutPercentage: input.rolloutPercentage,
          bundleUrl,
          bundleHash,
          bundleSize: input.file.size,
          bundleFileName: input.file.name,
          bundleStoragePath: storagePath,
        }),
      }
    );

    onProgress?.(100);
    return created;
  }

  const now = Date.now();
  const releaseId = `rel_${input.appId}_${now.toString(36)}`;
  const newRelease: ReleaseModel = {
    id: releaseId,
    appId: input.appId,
    ownerId: userId,
    environmentId: input.environmentId,
    platform: input.platform,
    targetAppVersion: input.targetAppVersion.trim(),
    releaseNotes: input.releaseNotes.trim(),
    isMandatory: input.isMandatory,
    rolloutPercentage: input.rolloutPercentage,
    status: 'active',
    bundleFileName: input.file.name,
    bundleUrl: `https://sandbox.local/bundles/${input.appId}/${releaseId}/${encodeURIComponent(input.file.name)}`,
    bundleStoragePath: `bundles/${input.appId}/${releaseId}/${input.file.name}`,
    bundleHash,
    bundleSize: input.file.size,
    stats: { downloads: 0, applied: 0, rollbacks: 0 },
    downloadCount: 0,
    createdBy: userId,
    createdAt: now,
  };

  saveSandboxReleases([newRelease, ...getSandboxReleases()]);
  onProgress?.(100);
  return newRelease;
}

export async function updateRelease(
  appId: string,
  releaseId: string,
  updates: Partial<Pick<ReleaseModel, 'rolloutPercentage' | 'status' | 'isMandatory' | 'releaseNotes'>>,
  userId: string
): Promise<void> {
  if (!userId) throw new Error('Authentication required.');

  if (isFirebaseConfigured) {
    await apiRequest<{ success: boolean }>(
      `/api/v1/apps/${encodeURIComponent(appId)}/releases/${encodeURIComponent(releaseId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(updates),
      }
    );
    return;
  }

  const list = getSandboxReleases();
  const updated = list.map((r) =>
    r.id === releaseId && r.ownerId === userId
      ? { ...r, ...updates, updatedAt: Date.now() }
      : r
  );
  saveSandboxReleases(updated);
}

export async function rollbackRelease(
  appId: string,
  releaseId: string,
  userId: string
): Promise<{ rolledBackReleaseId: string; reactivatedReleaseId: string | null; message: string }> {
  if (!userId) throw new Error('Authentication required.');

  if (isFirebaseConfigured) {
    return apiRequest<{
      rolledBackReleaseId: string;
      reactivatedReleaseId: string | null;
      message: string;
    }>(
      `/api/v1/apps/${encodeURIComponent(appId)}/releases/${encodeURIComponent(releaseId)}/rollback`,
      { method: 'POST' }
    );
  }

  const list = getSandboxReleases();
  const target = list.find((r) => r.id === releaseId && r.appId === appId && r.ownerId === userId);
  if (!target) throw new Error('Release not found');

  const previous = list
    .filter(
      (r) =>
        r.id !== releaseId &&
        r.appId === appId &&
        r.ownerId === userId &&
        r.environmentId === target.environmentId &&
        r.platform === target.platform &&
        r.createdAt < target.createdAt
    )
    .sort((a, b) => b.createdAt - a.createdAt)[0];

  const now = Date.now();
  const next = list.map((r) => {
    if (r.id === releaseId) return { ...r, status: 'rolled_back' as const, updatedAt: now };
    if (previous && r.id === previous.id) return { ...r, status: 'active' as const, updatedAt: now };
    return r;
  });
  saveSandboxReleases(next);

  return {
    rolledBackReleaseId: releaseId,
    reactivatedReleaseId: previous?.id ?? null,
    message: previous
      ? `Rolled back ${releaseId} and reactivated ${previous.id}`
      : `Rolled back ${releaseId}; no prior release found for ${target.platform}.`,
  };
}

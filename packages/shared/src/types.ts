export type TargetPlatform = 'android' | 'ios' | 'universal';

export type ReleaseStatus = 'active' | 'disabled' | 'rolled_back';

export type TelemetryEventType =
  | 'check'
  | 'download_start'
  | 'download_success'
  | 'applied'
  | 'failed_rollback';

export interface AppEnvironment {
  id: string;
  name: string;
  suffix: string;
  computedPackageName: string;
  deploymentKey: string;
}

export interface AppModel {
  id: string;
  name: string;
  basePackageName: string;
  platforms: TargetPlatform[];
  environments: AppEnvironment[];
  ownerId: string;
  createdAt: number;
  updatedAt: number;
}

export interface DeploymentKeyRecord {
  appId: string;
  environmentId: string;
  ownerId: string;
  createdAt: number;
}

export interface ReleaseStats {
  downloads: number;
  applied: number;
  rollbacks: number;
}

export interface ReleaseModel {
  id: string;
  appId: string;
  ownerId: string;
  environmentId: string;
  platform: TargetPlatform;
  targetAppVersion: string;
  releaseNotes: string;
  isMandatory: boolean;
  rolloutPercentage: number; // 1-100
  status: ReleaseStatus;

  bundleFileName: string;
  bundleUrl: string;
  bundleStoragePath?: string;
  bundleHash: string; // SHA-256 hex (64 chars)
  bundleSize: number; // bytes

  stats: ReleaseStats;
  downloadCount: number; // kept in sync with stats.applied/downloads for display convenience

  createdBy: string;
  createdAt: number;
  updatedAt?: number;
}

export interface UserApiKey {
  id: string; // SHA-256 hash of raw key
  name: string;
  keyPrefix: string; // e.g. ota_live_sec_a1b2c3d4
  userId: string;
  status: 'active' | 'revoked';
  lastUsedAt?: number;
  createdAt: number;
}

export interface CreateApiKeyResponse {
  keyRecord: UserApiKey;
  secretKey: string; // Returned once at creation time
}

export interface UserProfile {
  uid: string;
  email: string | null;
  displayName: string | null;
}

export interface UpdateCheckResponse {
  isAvailable: boolean;
  updateId?: string;
  downloadUrl?: string;
  bundleHash?: string;
  bundleSize?: number;
  isMandatory?: boolean;
  targetAppVersion?: string;
  releaseNotes?: string;
  fileName?: string;
  createdAt?: number;
  message?: string;
  diagnostics?: {
    appId?: string;
    environmentId?: string;
    rolloutBucket?: number;
    rolloutPercentage?: number;
    matchedVersion?: string;
  };
}

export interface PresignedUploadResponse {
  releaseId: string;
  storagePath: string;
  uploadUrl: string;
  publicUrl: string;
  expiresAt: number;
}

export interface AnalyticsEventRecord {
  id: string;
  releaseId: string;
  appId: string;
  ownerId: string;
  event: TelemetryEventType;
  platform: string;
  deviceId: string;
  appVersion?: string;
  errorMessage?: string;
  timestamp: number;
}

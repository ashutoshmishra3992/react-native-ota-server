import type { CreateApiKeyResponse, UserApiKey } from '@shared/types';
import { isFirebaseConfigured } from '../config/firebase';
import { apiRequest } from './apiClient';
import { getSandboxApiKeys, saveSandboxApiKeys } from './sandboxStore';
import { generateRandomKey } from '../utils/hash';

export async function fetchApiKeys(userId: string): Promise<UserApiKey[]> {
  if (!userId) return [];

  if (isFirebaseConfigured) {
    const data = await apiRequest<{ keys: UserApiKey[] }>('/api/v1/api-keys');
    return data.keys;
  }

  return getSandboxApiKeys()
    .filter((k) => k.userId === userId)
    .sort((a, b) => b.createdAt - a.createdAt);
}

export async function createApiKey(name: string, userId: string): Promise<CreateApiKeyResponse> {
  if (!userId) throw new Error('Authentication required to create API keys.');

  if (isFirebaseConfigured) {
    return apiRequest<CreateApiKeyResponse>('/api/v1/api-keys', {
      method: 'POST',
      body: JSON.stringify({ name: name.trim() }),
    });
  }

  const secretKey = generateRandomKey('ota_live_sec');
  const keyRecord: UserApiKey = {
    id: `hash_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
    name: name.trim(),
    keyPrefix: secretKey.slice(0, 20),
    userId,
    status: 'active',
    createdAt: Date.now(),
  };
  saveSandboxApiKeys([keyRecord, ...getSandboxApiKeys()]);
  return { keyRecord, secretKey };
}

export async function revokeApiKey(keyId: string, userId: string): Promise<void> {
  if (!userId) throw new Error('Authentication required.');

  if (isFirebaseConfigured) {
    await apiRequest<{ success: boolean }>(`/api/v1/api-keys/${encodeURIComponent(keyId)}`, {
      method: 'DELETE',
    });
    return;
  }

  saveSandboxApiKeys(
    getSandboxApiKeys().map((k) =>
      k.id === keyId && k.userId === userId ? { ...k, status: 'revoked' as const } : k
    )
  );
}

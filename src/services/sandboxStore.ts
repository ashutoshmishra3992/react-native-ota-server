import type { AppModel, ReleaseModel, UserApiKey } from '@shared/types';

const APPS_KEY = 'airota_v2_apps';
const RELEASES_KEY = 'airota_v2_releases';
const API_KEYS_KEY = 'airota_v2_api_keys';

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  localStorage.setItem(key, JSON.stringify(value));
}

export function getSandboxApps(): AppModel[] {
  return readJson<AppModel[]>(APPS_KEY, []);
}

export function saveSandboxApps(apps: AppModel[]): void {
  writeJson(APPS_KEY, apps);
}

export function getSandboxReleases(): ReleaseModel[] {
  return readJson<ReleaseModel[]>(RELEASES_KEY, []);
}

export function saveSandboxReleases(releases: ReleaseModel[]): void {
  writeJson(RELEASES_KEY, releases);
}

export function getSandboxApiKeys(): UserApiKey[] {
  return readJson<UserApiKey[]>(API_KEYS_KEY, []);
}

export function saveSandboxApiKeys(keys: UserApiKey[]): void {
  writeJson(API_KEYS_KEY, keys);
}

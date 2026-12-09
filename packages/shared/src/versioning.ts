import semver from 'semver';
import type { TargetPlatform } from './types';

export function normalizePackageName(value: string): string {
  return value.trim().toLowerCase();
}

export function normalizeEnvSuffix(value: string): string {
  return value.trim().toLowerCase();
}

export function computePackageName(basePackageName: string, suffix: string): string {
  return `${normalizePackageName(basePackageName)}${normalizeEnvSuffix(suffix)}`;
}

export function slugifyEnvironmentId(name: string): string {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || 'env';
}

export function isValidSemverRange(range: string): boolean {
  const trimmed = range.trim();
  if (!trimmed) return false;
  return semver.validRange(trimmed) !== null;
}

export function matchesAppVersion(binaryVersion: string, targetRange: string): boolean {
  const cleanBinary = binaryVersion.trim();
  const cleanRange = targetRange.trim();
  if (!cleanBinary || !cleanRange) return false;

  if (cleanBinary === cleanRange) return true;

  const normalizedBinary =
    semver.valid(cleanBinary) ?? semver.coerce(cleanBinary)?.version ?? null;
  if (!normalizedBinary) return false;

  try {
    return semver.satisfies(normalizedBinary, cleanRange);
  } catch {
    return false;
  }
}

export function getAllowedReleasePlatforms(appPlatforms: TargetPlatform[]): TargetPlatform[] {
  const hasUniversal = appPlatforms.includes('universal');
  const hasAndroid = appPlatforms.includes('android');
  const hasIos = appPlatforms.includes('ios');

  if (hasUniversal || (hasAndroid && hasIos)) {
    return ['universal', 'android', 'ios'];
  }
  if (hasAndroid) return ['android'];
  if (hasIos) return ['ios'];
  return ['universal', 'android', 'ios'];
}

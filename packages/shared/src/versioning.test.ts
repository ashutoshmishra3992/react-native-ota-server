import { describe, expect, it } from 'vitest';
import {
  computePackageName,
  getAllowedReleasePlatforms,
  isValidSemverRange,
  matchesAppVersion,
  slugifyEnvironmentId,
} from './versioning';
import { createAppSchema, createReleaseSchema, telemetryReportSchema } from './schemas';

describe('shared versioning helpers', () => {
  it('validates semver ranges and rejects invalid inputs', () => {
    expect(isValidSemverRange('1.0.0')).toBe(true);
    expect(isValidSemverRange('^1.2.0')).toBe(true);
    expect(isValidSemverRange('>=1.0.0 <2.0.0')).toBe(true);
    expect(isValidSemverRange('')).toBe(false);
    expect(isValidSemverRange('not-a-version')).toBe(false);
  });

  it('matches binary versions against exact and semver ranges', () => {
    expect(matchesAppVersion('1.2.3', '^1.0.0')).toBe(true);
    expect(matchesAppVersion('2.0.0', '^1.0.0')).toBe(false);
    expect(matchesAppVersion('1.2', '^1.0.0')).toBe(true);
    expect(matchesAppVersion('1.0.0-rc.1', '1.0.0-rc.1')).toBe(true);
    expect(matchesAppVersion('invalid', '^1.0.0')).toBe(false);
  });

  it('computes normalized package names and environment slugs', () => {
    expect(computePackageName('COM.Acme.App ', ' .Staging')).toBe('com.acme.app.staging');
    expect(slugifyEnvironmentId('QA / Pre-Prod')).toBe('qa-pre-prod');
  });

  it('derives allowed release platforms from app platforms', () => {
    expect(getAllowedReleasePlatforms(['ios'])).toEqual(['ios']);
    expect(getAllowedReleasePlatforms(['android'])).toEqual(['android']);
    expect(getAllowedReleasePlatforms(['android', 'ios'])).toEqual(['universal', 'android', 'ios']);
  });
});

describe('shared Zod schemas', () => {
  it('enforces reverse-DNS lowercase package names', () => {
    const valid = createAppSchema.safeParse({
      name: 'ShopSphere',
      basePackageName: 'COM.ShopSphere.App',
      platforms: ['android', 'ios'],
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.basePackageName).toBe('com.shopsphere.app');
    }

    const invalid = createAppSchema.safeParse({
      name: 'ShopSphere',
      basePackageName: 'invalidpackage',
      platforms: ['android'],
    });
    expect(invalid.success).toBe(false);
  });

  it('validates rolloutPercentage bounds 1..100 and SHA-256 hash', () => {
    const validHash = 'a'.repeat(64);
    expect(
      createReleaseSchema.safeParse({
        environmentId: 'production',
        platform: 'android',
        targetAppVersion: '^1.0.0',
        rolloutPercentage: 1,
        bundleUrl: 'https://storage.googleapis.com/bucket/bundle.zip',
        bundleHash: validHash,
      }).success
    ).toBe(true);

    expect(
      createReleaseSchema.safeParse({
        environmentId: 'production',
        targetAppVersion: '^1.0.0',
        rolloutPercentage: 0,
        bundleUrl: 'https://storage.googleapis.com/bucket/bundle.zip',
        bundleHash: validHash,
      }).success
    ).toBe(false);

    expect(
      createReleaseSchema.safeParse({
        environmentId: 'production',
        targetAppVersion: '^1.0.0',
        bundleUrl: 'https://storage.googleapis.com/bucket/bundle.zip',
        bundleHash: 'short',
      }).success
    ).toBe(false);
  });

  it('restricts telemetry events to known enum values', () => {
    expect(
      telemetryReportSchema.safeParse({
        releaseId: 'rel_1',
        event: 'applied',
        platform: 'ios',
      }).success
    ).toBe(true);

    expect(
      telemetryReportSchema.safeParse({
        releaseId: 'rel_1',
        event: 'arbitrary_event',
      }).success
    ).toBe(false);
  });
});

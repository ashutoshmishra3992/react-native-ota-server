import { z } from 'zod';
import { isValidSemverRange } from './versioning';

export const PACKAGE_NAME_REGEX = /^[a-z][a-z0-9_]*(\.[a-z0-9_]+)+$/;
export const ENV_SUFFIX_REGEX = /^(\.[a-z0-9_]+)*$/;
export const SHA256_HEX_REGEX = /^[a-f0-9]{64}$/i;

export const targetPlatformSchema = z.enum(['android', 'ios', 'universal']);
export const releaseStatusSchema = z.enum(['active', 'disabled', 'rolled_back']);
export const telemetryEventSchema = z.enum([
  'check',
  'download_start',
  'download_success',
  'applied',
  'failed_rollback',
]);

export const environmentInputSchema = z.object({
  id: z.string().trim().min(1).max(40).optional(),
  name: z.string().trim().min(1, 'Environment name is required').max(40),
  suffix: z
    .string()
    .trim()
    .transform(v => v.toLowerCase())
    .refine(v => ENV_SUFFIX_REGEX.test(v), {
      message: 'Suffix must be empty or start with a dot (e.g. .staging)',
    }),
});

export const createAppSchema = z.object({
  name: z.string().trim().min(2, 'App name must be at least 2 characters').max(80),
  basePackageName: z
    .string()
    .trim()
    .transform(v => v.toLowerCase())
    .refine(v => PACKAGE_NAME_REGEX.test(v), {
      message: 'Must be a valid reverse-DNS identifier (e.g. com.company.app)',
    }),
  platforms: z.array(targetPlatformSchema).min(1, 'Select at least one platform'),
  environments: z.array(environmentInputSchema).min(1).max(10).optional(),
});

export const updateAppSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  platforms: z.array(targetPlatformSchema).min(1).optional(),
});

export const createReleaseSchema = z.object({
  environmentId: z.string().trim().min(1, 'Environment is required'),
  platform: targetPlatformSchema.default('universal'),
  targetAppVersion: z
    .string()
    .trim()
    .min(1, 'Target binary version is required')
    .refine(isValidSemverRange, {
      message: 'Must be a valid semver version or range (e.g. 1.0.0, ^1.2.0, >=2.0.0)',
    }),
  isMandatory: z.boolean().default(false),
  rolloutPercentage: z.number().int().min(1).max(100).default(100),
  releaseNotes: z.string().trim().max(2000).default(''),
  bundleUrl: z.string().url('bundleUrl must be a valid URL'),
  bundleHash: z
    .string()
    .trim()
    .transform(v => v.toLowerCase())
    .refine(v => SHA256_HEX_REGEX.test(v), {
      message: 'bundleHash must be a 64-character SHA-256 hex digest',
    }),
  bundleSize: z.number().int().nonnegative().max(200 * 1024 * 1024).default(0),
  bundleFileName: z.string().trim().min(1).max(180).default('bundle.zip'),
  bundleStoragePath: z.string().trim().max(400).optional(),
});

export const updateReleaseSchema = z
  .object({
    rolloutPercentage: z.number().int().min(1).max(100).optional(),
    status: releaseStatusSchema.optional(),
    isMandatory: z.boolean().optional(),
    releaseNotes: z.string().trim().max(2000).optional(),
  })
  .refine(data => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

export const presignUploadSchema = z.object({
  fileName: z
    .string()
    .trim()
    .min(1)
    .max(180)
    .refine(name => !name.includes('/') && !name.includes('..'), {
      message: 'Invalid fileName',
    }),
  contentType: z.string().trim().min(1).max(120).default('application/octet-stream'),
});

export const updateCheckQuerySchema = z.object({
  deploymentKey: z.string().trim().min(4, 'deploymentKey is required'),
  appVersion: z.string().trim().min(1, 'appVersion is required'),
  platform: z.enum(['android', 'ios', 'universal']).default('universal'),
  currentHash: z.string().trim().max(128).optional().default(''),
  deviceId: z.string().trim().max(160).optional().default('anonymous-device'),
});

export const telemetryReportSchema = z.object({
  releaseId: z.string().trim().min(1, 'releaseId is required'),
  event: telemetryEventSchema,
  platform: z.string().trim().max(32).default('unknown'),
  deviceId: z.string().trim().max(160).default('anonymous'),
  appVersion: z.string().trim().max(40).optional(),
  errorMessage: z.string().trim().max(500).optional(),
});

export const createApiKeySchema = z.object({
  name: z.string().trim().min(2, 'Key name must be at least 2 characters').max(80),
});

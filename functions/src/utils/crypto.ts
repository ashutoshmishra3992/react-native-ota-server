import * as crypto from "node:crypto";

export function generateKey(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(16).toString("hex")}`;
}

export function hashApiKey(rawKey: string): string {
  return crypto.createHash("sha256").update(rawKey).digest("hex");
}

export function getRolloutBucket(deviceId: string, releaseId: string): number {
  const digest = crypto
    .createHash("sha256")
    .update(`${deviceId}:${releaseId}`)
    .digest("hex");
  const num = parseInt(digest.substring(0, 8), 16);
  return num % 100;
}

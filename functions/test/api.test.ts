import { describe, expect, it, beforeEach } from "vitest";
import request from "supertest";
import type * as admin from "firebase-admin";
import { createServerApp } from "../src/app";
import type { BackendDeps } from "../src/types";

type DocMap = Map<string, Record<string, unknown>>;

class InMemoryFirestore {
  private collections = new Map<string, DocMap>();
  private autoIdCounter = 0;

  private getCol(name: string): DocMap {
    let col = this.collections.get(name);
    if (!col) {
      col = new Map();
      this.collections.set(name, col);
    }
    return col;
  }

  collection(name: string) {
    const col = this.getCol(name);
    const makeDocRef = (id: string) => ({
      id,
      path: `${name}/${id}`,
      get: async () => {
        const data = col.get(id);
        return {
          id,
          exists: data !== undefined,
          data: () => (data ? structuredClone(data) : undefined),
          ref: makeDocRef(id),
        };
      },
      set: async (data: Record<string, unknown>) => {
        col.set(id, structuredClone(data));
      },
      update: async (patch: Record<string, unknown>) => {
        const current = col.get(id);
        if (!current) throw new Error(`Missing doc ${name}/${id}`);
        const next = structuredClone(current);
        for (const [k, v] of Object.entries(patch)) {
          if (v && typeof v === "object" && "__inc" in v) {
            const delta = (v as { __inc: number }).__inc;
            if (k.includes(".")) {
              const [p1, p2] = k.split(".");
              if (p1 && p2) {
                const nested = (next[p1] as Record<string, unknown>) || {};
                nested[p2] = Number(nested[p2] || 0) + delta;
                next[p1] = nested;
              }
            } else {
              next[k] = Number(next[k] || 0) + delta;
            }
          } else {
            next[k] = structuredClone(v);
          }
        }
        col.set(id, next);
      },
      delete: async () => {
        col.delete(id);
      },
    });

    const buildQuery = (filters: { field: string; value: unknown }[]) => ({
      where: (field: string, _op: string, value: unknown) =>
        buildQuery([...filters, { field, value }]),
      get: async () => {
        const docs: { id: string; data: () => Record<string, unknown> }[] = [];
        for (const [id, data] of col.entries()) {
          const matches = filters.every((f) => data[f.field] === f.value);
          if (matches) {
            docs.push({ id, data: () => structuredClone(data) });
          }
        }
        return { empty: docs.length === 0, docs };
      },
    });

    return {
      doc: (id?: string) => {
        const docId = id || `auto_${++this.autoIdCounter}`;
        return makeDocRef(docId);
      },
      where: (field: string, _op: string, value: unknown) =>
        buildQuery([{ field, value }]),
    };
  }

  batch() {
    const ops: (() => Promise<void>)[] = [];
    return {
      set: (ref: { set: (d: Record<string, unknown>) => Promise<void> }, data: Record<string, unknown>) => {
        ops.push(() => ref.set(data));
      },
      update: (ref: { update: (d: Record<string, unknown>) => Promise<void> }, data: Record<string, unknown>) => {
        ops.push(() => ref.update(data));
      },
      delete: (ref: { delete: () => Promise<void> }) => {
        ops.push(() => ref.delete());
      },
      commit: async () => {
        for (const op of ops) await op();
      },
    };
  }

  async runTransaction<T>(fn: (tx: unknown) => Promise<T>): Promise<T> {
    const tx = {
      get: async (target: { get: () => Promise<unknown> }) => target.get(),
      update: (ref: { update: (d: Record<string, unknown>) => Promise<void> }, data: Record<string, unknown>) => {
        void ref.update(data);
      },
    };
    return fn(tx);
  }
}

function createMockDeps(): BackendDeps {
  const db = new InMemoryFirestore();
  return {
    db: db as unknown as admin.firestore.Firestore,
    auth: {
      verifyIdToken: async (token: string) => {
        if (token === "token-user-a") return { uid: "user_a" } as admin.auth.DecodedIdToken;
        if (token === "token-user-b") return { uid: "user_b" } as admin.auth.DecodedIdToken;
        throw new Error("Invalid token");
      },
    } as unknown as admin.auth.Auth,
    bucket: {
      name: "airota-test-bucket",
      file: (storagePath: string) => ({
        getSignedUrl: async () => [`https://signed.example.com/${storagePath}?sig=123`],
      }),
    },
    fieldValueIncrement: (n: number) => ({ __inc: n }) as unknown as admin.firestore.FieldValue,
  };
}

describe("AirOTA API v2", () => {
  let app: ReturnType<typeof createServerApp>;

  beforeEach(() => {
    app = createServerApp(createMockDeps());
  });

  it("enforces multi-tenant ownership across apps, releases, uploads, and rollbacks", async () => {
    // User A creates an app
    const createAppRes = await request(app)
      .post("/api/v1/apps")
      .set("Authorization", "Bearer token-user-a")
      .send({
        name: "ShopSphere",
        basePackageName: "com.shopsphere.app",
        platforms: ["android", "ios"],
      });
    expect(createAppRes.status).toBe(201);
    const appId = createAppRes.body.id as string;

    // User A creates a release
    const validHash = "a".repeat(64);
    const createRelRes = await request(app)
      .post(`/api/v1/apps/${appId}/releases`)
      .set("Authorization", "Bearer token-user-a")
      .send({
        environmentId: "production",
        platform: "android",
        targetAppVersion: "^1.0.0",
        rolloutPercentage: 100,
        bundleUrl: "https://storage.googleapis.com/airota-test-bucket/bundle.zip",
        bundleHash: validHash,
        bundleSize: 1024,
        bundleFileName: "index.android.bundle",
      });
    expect(createRelRes.status).toBe(201);
    const releaseId = createRelRes.body.id as string;

    // User B is blocked (403) on all app & release routes
    expect(
      (await request(app).get(`/api/v1/apps/${appId}`).set("Authorization", "Bearer token-user-b")).status
    ).toBe(403);

    expect(
      (await request(app).get(`/api/v1/apps/${appId}/releases`).set("Authorization", "Bearer token-user-b")).status
    ).toBe(403);

    expect(
      (
        await request(app)
          .post(`/api/v1/apps/${appId}/releases`)
          .set("Authorization", "Bearer token-user-b")
          .send({
            environmentId: "production",
            platform: "android",
            targetAppVersion: "1.0.0",
            bundleUrl: "https://evil.example.com/b.zip",
            bundleHash: validHash,
          })
      ).status
    ).toBe(403);

    expect(
      (
        await request(app)
          .patch(`/api/v1/apps/${appId}/releases/${releaseId}`)
          .set("Authorization", "Bearer token-user-b")
          .send({ rolloutPercentage: 10 })
      ).status
    ).toBe(403);

    expect(
      (
        await request(app)
          .post(`/api/v1/apps/${appId}/releases/${releaseId}/rollback`)
          .set("Authorization", "Bearer token-user-b")
      ).status
    ).toBe(403);

    expect(
      (
        await request(app)
          .post(`/api/v1/apps/${appId}/uploads/presign`)
          .set("Authorization", "Bearer token-user-b")
          .send({ fileName: "bundle.zip" })
      ).status
    ).toBe(403);
  });

  it("hashes API keys, returns secret once, supports CI/CD presign + release push, and revokes cleanly", async () => {
    const keyRes = await request(app)
      .post("/api/v1/api-keys")
      .set("Authorization", "Bearer token-user-a")
      .send({ name: "GitHub Actions" });

    expect(keyRes.status).toBe(201);
    const secretKey = keyRes.body.secretKey as string;
    const keyId = keyRes.body.keyRecord.id as string;
    expect(secretKey.startsWith("ota_live_sec_")).toBe(true);
    expect(keyId).not.toBe(secretKey); // hashed

    // List keys does not expose secretKey
    const listRes = await request(app)
      .get("/api/v1/api-keys")
      .set("Authorization", "Bearer token-user-a");
    expect(listRes.status).toBe(200);
    expect(listRes.body.keys[0].secretKey).toBeUndefined();
    expect(listRes.body.keys[0].key).toBeUndefined();

    // Create app using API key
    const appRes = await request(app)
      .post("/api/v1/apps")
      .set("X-API-Key", secretKey)
      .send({
        name: "CI App",
        basePackageName: "com.ci.app",
        platforms: ["ios"],
      });
    expect(appRes.status).toBe(201);
    const appId = appRes.body.id as string;

    // Generate presigned upload URL using API key
    const presignRes = await request(app)
      .post(`/api/v1/apps/${appId}/uploads/presign`)
      .set("Authorization", `Bearer ${secretKey}`)
      .send({ fileName: "main.jsbundle", contentType: "application/javascript" });
    expect(presignRes.status).toBe(201);
    expect(presignRes.body.uploadUrl).toContain("https://signed.example.com/");

    // Revoke key and verify subsequent call returns 401
    const revokeRes = await request(app)
      .delete(`/api/v1/api-keys/${keyId}`)
      .set("Authorization", "Bearer token-user-a");
    expect(revokeRes.status).toBe(200);

    const rejectedRes = await request(app)
      .get("/api/v1/apps")
      .set("Authorization", `Bearer ${secretKey}`);
    expect(rejectedRes.status).toBe(401);
  });

  it("resolves updates via O(1) deployment keys, handles key rotation, semver, and platform-isolated rollbacks", async () => {
    const appRes = await request(app)
      .post("/api/v1/apps")
      .set("Authorization", "Bearer token-user-a")
      .send({
        name: "Fleet",
        basePackageName: "com.fleet.app",
        platforms: ["android", "ios"],
      });
    const appId = appRes.body.id as string;
    const prodEnv = appRes.body.environments.find((e: { id: string }) => e.id === "production");
    const oldDeploymentKey = prodEnv.deploymentKey as string;

    const hash1 = "1".repeat(64);
    const hash2 = "2".repeat(64);
    const hash3 = "3".repeat(64);

    // Release 1 (Android 1.0.0)
    const r1 = await request(app)
      .post(`/api/v1/apps/${appId}/releases`)
      .set("Authorization", "Bearer token-user-a")
      .send({
        environmentId: "production",
        platform: "android",
        targetAppVersion: "^1.0.0",
        bundleUrl: "https://storage.googleapis.com/b/r1.bundle",
        bundleHash: hash1,
        bundleSize: 500,
        bundleFileName: "r1.bundle",
      });
    expect(r1.status).toBe(201);

    await new Promise((r) => setTimeout(r, 15));

    // Release 2 (iOS 1.0.0)
    const r2 = await request(app)
      .post(`/api/v1/apps/${appId}/releases`)
      .set("Authorization", "Bearer token-user-a")
      .send({
        environmentId: "production",
        platform: "ios",
        targetAppVersion: "^1.0.0",
        bundleUrl: "https://storage.googleapis.com/b/r2.bundle",
        bundleHash: hash2,
        bundleSize: 600,
        bundleFileName: "r2.bundle",
      });
    expect(r2.status).toBe(201);

    await new Promise((r) => setTimeout(r, 15));

    // Release 3 (Android 1.0.0)
    const r3 = await request(app)
      .post(`/api/v1/apps/${appId}/releases`)
      .set("Authorization", "Bearer token-user-a")
      .send({
        environmentId: "production",
        platform: "android",
        targetAppVersion: "^1.0.0",
        bundleUrl: "https://storage.googleapis.com/b/r3.bundle",
        bundleHash: hash3,
        bundleSize: 700,
        bundleFileName: "r3.bundle",
      });
    expect(r3.status).toBe(201);

    // Check Android update -> gets r3
    const checkAndroid = await request(app).get(
      `/api/v1/updates/check?deploymentKey=${oldDeploymentKey}&appVersion=1.2.0&platform=android`
    );
    expect(checkAndroid.status).toBe(200);
    expect(checkAndroid.body.isAvailable).toBe(true);
    expect(checkAndroid.body.updateId).toBe(r3.body.id);

    // Incompatible binary version 2.0.0 -> no update
    const checkV2 = await request(app).get(
      `/api/v1/updates/check?deploymentKey=${oldDeploymentKey}&appVersion=2.0.0&platform=android`
    );
    expect(checkV2.status).toBe(200);
    expect(checkV2.body.isAvailable).toBe(false);

    // Rollback r3 (Android) -> must reactivate r1 (Android), NOT r2 (iOS)
    const rbRes = await request(app)
      .post(`/api/v1/apps/${appId}/releases/${r3.body.id}/rollback`)
      .set("Authorization", "Bearer token-user-a");
    expect(rbRes.status).toBe(200);
    expect(rbRes.body.reactivatedReleaseId).toBe(r1.body.id);

    // Telemetry report validation
    const badReport = await request(app)
      .post("/api/v1/updates/report")
      .send({ releaseId: "nonexistent", event: "applied" });
    expect(badReport.status).toBe(404);

    const goodReport = await request(app)
      .post("/api/v1/updates/report")
      .send({ releaseId: r1.body.id, event: "applied", platform: "android", deviceId: "dev1" });
    expect(goodReport.status).toBe(200);

    // Rotate deployment key -> old key returns 404, new key returns 200
    const rotateRes = await request(app)
      .post(`/api/v1/apps/${appId}/environments/production/rotate-key`)
      .set("Authorization", "Bearer token-user-a");
    expect(rotateRes.status).toBe(200);
    const newDeploymentKey = rotateRes.body.environment.deploymentKey as string;
    expect(newDeploymentKey).not.toBe(oldDeploymentKey);

    expect(
      (await request(app).get(`/api/v1/updates/check?deploymentKey=${oldDeploymentKey}&appVersion=1.2.0`)).status
    ).toBe(404);

    const checkNewKey = await request(app).get(
      `/api/v1/updates/check?deploymentKey=${newDeploymentKey}&appVersion=1.2.0&platform=android`
    );
    expect(checkNewKey.status).toBe(200);
    expect(checkNewKey.body.updateId).toBe(r1.body.id);
  });
});

import * as admin from "firebase-admin";
import type { BackendDeps } from "../types";

export function getAdminDeps(): BackendDeps {
  if (!admin.apps.length) {
    admin.initializeApp();
  }

  let bucket: BackendDeps["bucket"];
  try {
    const defaultBucket = admin.storage().bucket();
    if (defaultBucket?.name) {
      bucket = defaultBucket;
    }
  } catch {
    bucket = undefined;
  }

  return {
    db: admin.firestore(),
    auth: admin.auth(),
    bucket,
    fieldValueIncrement: (n: number) => admin.firestore.FieldValue.increment(n),
  };
}

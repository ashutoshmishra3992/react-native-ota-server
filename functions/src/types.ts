import type { Request } from "express";
import type * as admin from "firebase-admin";
import type { AppModel } from "@shared/types";

export interface StorageFileLike {
  getSignedUrl(options: {
    version: "v4";
    action: "write";
    expires: number;
    contentType: string;
  }): Promise<[string]>;
}

export interface StorageBucketLike {
  name: string;
  file(path: string): StorageFileLike;
}

export interface BackendDeps {
  db: admin.firestore.Firestore;
  auth: admin.auth.Auth;
  bucket?: StorageBucketLike;
  fieldValueIncrement: (n: number) => admin.firestore.FieldValue;
}

export interface AuthenticatedRequest extends Request {
  userId?: string;
  appRecord?: AppModel;
}

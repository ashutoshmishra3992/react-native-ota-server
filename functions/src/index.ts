import { onRequest } from "firebase-functions/v2/https";
import { getAdminDeps } from "./config/firebase";
import { createServerApp } from "./app";

const app = createServerApp(getAdminDeps());

export const api = onRequest({ cors: true, maxInstances: 10 }, app);

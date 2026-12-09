import { build } from "esbuild";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

await build({
  entryPoints: [path.resolve(__dirname, "src/index.ts")],
  outfile: path.resolve(__dirname, "lib/index.js"),
  bundle: true,
  platform: "node",
  target: "node22",
  format: "cjs",
  sourcemap: true,
  external: [
    "firebase-admin",
    "firebase-admin/*",
    "firebase-functions",
    "firebase-functions/*",
    "express",
    "cors",
    "semver",
    "zod",
  ],
  alias: {
    "@shared": path.resolve(__dirname, "../packages/shared/src"),
  },
});

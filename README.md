# AirOTA — React Native Over-The-Air (OTA) Updates Server & Dashboard

<div align="center">

[![Live Web App](https://img.shields.io/badge/Live%20App-airota--server--83921.web.app-059669?style=for-the-badge&logo=firebase&logoColor=white)](https://airota-server-83921.web.app)
[![React](https://img.shields.io/badge/React-19.0-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-6.1-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-3.4-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
[![Firebase](https://img.shields.io/badge/Firebase-Functions_v2_%7C_Firestore_%7C_Storage-FFCA28?style=for-the-badge&logo=firebase&logoColor=black)](https://firebase.google.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=for-the-badge)](LICENSE)

<br/>

> **Live Web App & Control Center:**
> ### **[https://airota-server-83921.web.app](https://airota-server-83921.web.app)**

*Deploy React Native JS bundles, Hermes bytecode, and visual assets in seconds — without waiting for Apple App Store or Google Play Store review cycles.*

</div>

---

## Table of Contents

- [Overview](#overview)
- [Key Features](#key-features)
- [Architecture](#architecture)
- [Project Structure](#project-structure)
- [Quick Start (Local Development)](#quick-start-local-development)
- [Deploying to Firebase](#deploying-to-firebase)
- [Verification & Automated Testing](#verification--automated-testing)
- [REST API Reference](#rest-api-reference)
- [React Native 0.76+ Client Integration](#react-native-076-client-integration)
- [Security Architecture](#security-architecture)
- [License](#license)

---

## Overview

**AirOTA v2.0** is an open-source, multi-tenant Over-The-Air (OTA) update platform built for **React Native 0.76+ (New Architecture & Hermes compatible)** and powered by **Firebase Hosting, Cloud Functions v2, Cloud Firestore, Firebase Auth, and Cloud Storage**.

1. **Instant JS & Asset Delivery**: Ship Metro JS bundles, `.hbc` Hermes bytecode, and zipped asset archives directly to devices.
2. **O(1) Deployment Key Lookup**: Client update checks resolve `deploymentKey` directly via an indexed `deployment_keys` collection instead of scanning applications.
3. **Semver Binary Protection**: Gate releases with strict `semver` ranges (`1.0.0`, `^1.2.0`, `>=2.0.0`) validated identically across the UI, shared schemas, and backend API.
4. **Phased Rollouts (`1%–100%`)**: Gradually release updates using deterministic SHA-256 device bucketing (`0–99`) with live pause/resume controls.
5. **Platform-Safe Transactional Rollbacks**: Roll back faulty releases in one click, reactivating only the prior stable release for the matching app, environment, and platform.
6. **CI/CD Signed Uploads & Hashed API Keys**: Generate SHA-256 hashed `ota_live_sec_*` keys with one-time reveal and request short-lived GCS v4 signed upload URLs (`POST /api/v1/apps/:appId/uploads/presign`).

---

## Key Features

| Capability | Description |
| :--- | :--- |
| **Minimalist Animated Console** | Quiet light-mode UI (`#FAFAFA` / `#FFFFFF`), `motion/react` spring transitions (`reducedMotion="user"`), interactive Hero OTA Decision Engine, `Ctrl/Cmd+K` Command Palette, and toast/confirmation dialogs. |
| **Mobile-First Responsive UX** | Mobile bottom navigation dock, slide-over drawer, mobile bottom-sheet modals, and adaptive card lists replacing dense tables on narrow viewports. |
| **Multi-App & Environments** | Organize apps with `Development`, `Staging`, `Production`, or custom environments, smart package ID suggestion, reverse-DNS validation, and atomic key rotation. |
| **In-Browser Bundle Inspection** | Computes SHA-256 checksums via Web Crypto API and inspects `.zip` bundle archives with `jszip` prior to upload. |
| **Semver & Rollout Controls** | Live semver match preview in the release wizard, `1%–100%` staged rollout slider, mandatory reload flag, and pause/resume toggles. |
| **Interactive OTA Simulator** | Tests real `/api/v1/updates/check` and `/api/v1/updates/report` flows with a request inspector, rollout-bucket feedback, and crash-rollback simulation. |
| **Single-Source Developer Docs** | Synchronized REST API and React Native 0.76+ (`ReactHost`, `AppDelegate.swift`, `useOtaUpdater.ts`) guides across landing, public `/docs`, and dashboard views. |

---

## Architecture

```text
  +-----------------------------+          +------------------------------------+
  |   Developer / CI/CD         |          |  React Native App (0.76+ / Hermes) |
  | (Dashboard / GitHub Actions)|          |  MainApplication.kt / AppDelegate  |
  +--------------+--------------+          +------------------+-----------------+
                 |                                            |
   Presign + Push| (Hashed User API Key                       | GET /api/v1/updates/check
   or ID Token   |  or Firebase ID Token)                     | POST /api/v1/updates/report
                 v                                            v
  +--------------+--------------------------------------------+-----------------+
  |                   AirOTA REST API (Firebase Cloud Functions v2)             |
  |  • Zod request validation      • Owner-verified app/release middleware      |
  |  • O(1) deployment_keys lookup • SHA-256 rollout bucketing & semver match   |
  +--------------+--------------------------------------------+-----------------+
                 |                                            |
                 v                                            v
  +--------------+--------------+          +------------------+-----------------+
  |       Cloud Firestore       |          |        Firebase Cloud Storage      |
  | apps, deployment_keys,      |          | /bundles/{appId}/{releaseId}/...   |
  | releases, api_keys (hashed) |          | (100 MB limit, owner-only writes)  |
  +-----------------------------+          +------------------------------------+
```

---

## Project Structure

```text
react-native-ota-server/
├── firebase.json                     # Hosting rewrites (/api/** -> api) & rules config
├── firestore.rules                   # Strict ownerId / ownsApp() Firestore security rules
├── firestore.indexes.json            # Composite indexes for releases & analytics_events
├── storage.rules                     # Owner-restricted bundle writes (100 MB max)
├── package.json                      # Frontend scripts (typecheck, lint, test, build, test:e2e)
├── eslint.config.js                  # Root TypeScript + React Hooks ESLint config
├── packages/shared/src/              # Shared types, Zod schemas, and semver helpers
│   ├── types.ts
│   ├── schemas.ts
│   ├── versioning.ts
│   └── versioning.test.ts
├── functions/                        # Firebase Cloud Functions v2 REST API
│   ├── package.json
│   ├── build.mjs                     # esbuild bundler for Cloud Functions + @shared/*
│   ├── eslint.config.js
│   ├── vitest.config.ts
│   ├── src/
│   │   ├── index.ts                  # onRequest export (`api`)
│   │   ├── app.ts                    # Dependency-injected Express app
│   │   ├── config/firebase.ts        # Firebase Admin SDK context
│   │   ├── middleware/               # auth.ts (ID token + SHA-256 API keys), ownership.ts, validate.ts
│   │   ├── routes/                   # updates.ts, apps.ts, releases.ts, apiKeys.ts
│   │   └── utils/crypto.ts           # Key generation, SHA-256 hashing, rollout bucketing
│   └── test/api.test.ts              # Supertest API & multi-tenant isolation tests
├── src/
│   ├── App.tsx                       # Router + MotionConfig + ErrorBoundary, Toast, Confirm, Auth providers
│   ├── config/firebase.ts            # Firebase Web SDK initialization
│   ├── context/AuthContext.tsx       # Firebase Auth & Local Sandbox mode context
│   ├── components/
│   │   ├── auth/ProtectedRoute.tsx
│   │   ├── layout/                   # Navbar.tsx, Sidebar.tsx, DashboardLayout.tsx (desktop + mobile dock)
│   │   ├── motion/                   # MotionPrimitives.tsx (spring transitions, stagger, page reveal)
│   │   └── ui/                       # Modal (bottom-sheet on mobile), CodeBlock, CommandPalette, Toast, ConfirmDialog, ErrorBoundary
│   ├── features/docs/docsContent.ts  # Single-source API & RN 0.76+ SDK snippets
│   ├── pages/                        # LandingPage, LoginPage, DashboardOverview, AppsListPage,
│   │                                 # AppDetailsPage, ReleasesListPage, NewReleaseModal,
│   │                                 # CreateAppModal (+ CreateAppModal.test.tsx), RestApiDocsPage,
│   │                                 # SdkGuidePage, PublicDocsPage, SimulatorPage
│   ├── services/                     # apiClient.ts, appsService.ts, releasesService.ts,
│   │                                 # apiKeysService.ts, sandboxStore.ts
│   └── utils/                        # bundleInspector.ts (JSZip), hash.ts (Web Crypto), formatters.ts
└── tests/e2e.mjs                     # Playwright E2E test suite
```

---

## Quick Start (Local Development)

### 1. Prerequisites
- **Node.js**: v22+ (tested with Node 24)
- **npm**: v10+
- **Firebase CLI**: `npm install -g firebase-tools`

### 2. Install Dependencies
```bash
# Install frontend & shared test dependencies
npm install

# Install Cloud Functions dependencies
cd functions && npm install && cd ..
```

### 3. Environment Configuration (Optional for Local Sandbox)
- **Local Sandbox Mode**: If `.env` is omitted, the frontend automatically runs in a clearly badged **Local Sandbox Mode** backed by browser `localStorage`—useful for UI exploration and E2E verification without Firebase credentials.
- **Connected Firebase Mode**: Copy `.env.example` to `.env` and fill in your Firebase Web App credentials:
```bash
cp .env.example .env
```

```env
VITE_FIREBASE_API_KEY=AIzaSy...
VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your-project-id
VITE_FIREBASE_STORAGE_BUCKET=your-project.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=123456789012
VITE_FIREBASE_APP_ID=1:123456789012:web:abcdef123456
```

### 4. Run Locally
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000).

---

## Deploying to Firebase

### 1. Select Project
```bash
firebase login
firebase use <your-project-id>
```

### 2. Build and Deploy
```bash
# Build React frontend (dist/)
npm run build

# Typecheck, bundle @shared/*, and build Cloud Functions (functions/lib/index.js)
cd functions && npm run build && cd ..

# Deploy Hosting, Cloud Functions v2, Firestore rules/indexes, and Storage rules
firebase deploy
```

---

## Verification & Automated Testing

### Unit, Lint, Typecheck & API Integration Tests
```bash
# Frontend + shared schemas (typecheck, ESLint, Vitest, Vite build)
npm run typecheck && npm run lint && npm test && npm run build

# Cloud Functions backend (typecheck, ESLint, Supertest API tests, esbuild)
cd functions && npm run typecheck && npm run lint && npm test && npm run build
```

### Playwright End-to-End Tests
Run against a local `vite preview` server (in Local Sandbox mode when `.env` is absent) or pass `E2E_BASE_URL`:
```bash
npm run test:e2e
```

---

## REST API Reference

All management endpoints require `Authorization: Bearer <TOKEN>` or `X-API-Key: <OTA_API_KEY>` (accepting either a Firebase ID token or a generated `ota_live_sec_*` User API Key).

| Method | Endpoint | Auth | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/health` | Public | Service health check |
| `GET` | `/api/v1/updates/check` | `deploymentKey` | Check for compatible OTA updates (`appVersion`, `platform`, `currentHash`, `deviceId`) |
| `POST` | `/api/v1/updates/report` | Public (validated `releaseId`) | Report telemetry (`check`, `download_start`, `download_success`, `applied`, `failed_rollback`) |
| `GET` | `/api/v1/apps` | Bearer / API Key | List owned applications |
| `POST` | `/api/v1/apps` | Bearer / API Key | Create app + atomic `deployment_keys` records |
| `GET` / `PATCH` / `DELETE` | `/api/v1/apps/:appId` | Owner | Inspect, update, or delete app and its deployment keys |
| `POST` | `/api/v1/apps/:appId/environments` | Owner | Add environment channel |
| `POST` | `/api/v1/apps/:appId/environments/:envId/rotate-key` | Owner | Atomically rotate an environment's `deploymentKey` |
| `DELETE` | `/api/v1/apps/:appId/environments/:envId` | Owner | Delete non-final environment |
| `GET` / `POST` | `/api/v1/apps/:appId/releases` | Owner | List or publish OTA releases |
| `POST` | `/api/v1/apps/:appId/uploads/presign` | Owner | Request short-lived GCS v4 signed `PUT` URL for CI/CD uploads |
| `PATCH` | `/api/v1/apps/:appId/releases/:releaseId` | Owner | Update rollout (`1–100`), status (`active`/`disabled`), or notes |
| `POST` | `/api/v1/apps/:appId/releases/:releaseId/rollback` | Owner | Transactionally roll back and reactivate prior same-platform release |
| `GET` / `POST` | `/api/v1/api-keys` | Bearer / API Key | List masked keys or generate a new SHA-256 hashed key |
| `DELETE` | `/api/v1/api-keys/:keyId` | Owner | Revoke an API key |

### Example: CI/CD Presigned Upload & Release
```bash
# 1. Request signed GCS upload URL
PRESIGN=$(curl -s -X POST "https://<your-project-id>.web.app/api/v1/apps/<APP_ID>/uploads/presign" \
  -H "Authorization: Bearer $OTA_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"fileName":"bundle.zip","contentType":"application/zip"}')

UPLOAD_URL=$(echo "$PRESIGN" | jq -r '.uploadUrl')
PUBLIC_URL=$(echo "$PRESIGN" | jq -r '.publicUrl')

# 2. Upload bundle archive directly to Cloud Storage
curl -X PUT "$UPLOAD_URL" -H "Content-Type: application/zip" --upload-file bundle.zip

# 3. Publish release metadata
curl -X POST "https://<your-project-id>.web.app/api/v1/apps/<APP_ID>/releases" \
  -H "Authorization: Bearer $OTA_API_KEY" \
  -H "Content-Type: application/json" \
  -d "{
    \"environmentId\": \"production\",
    \"platform\": \"android\",
    \"targetAppVersion\": \"^1.0.0\",
    \"isMandatory\": true,
    \"rolloutPercentage\": 25,
    \"releaseNotes\": \"Hotfix release\",
    \"bundleUrl\": \"$PUBLIC_URL\",
    \"bundleHash\": \"$BUNDLE_HASH\",
    \"bundleSize\": $BUNDLE_SIZE,
    \"bundleFileName\": \"bundle.zip\"
  }"
```

---

## React Native 0.76+ Client Integration

### 1. Android (`MainApplication.kt` — New Architecture / `ReactHost`)
```kotlin
override val reactNativeHost: ReactNativeHost =
  object : DefaultReactNativeHost(this) {
    override fun getPackages(): List<ReactPackage> = PackageList(this).packages
    override fun getJSMainModuleName(): String = "index"
    override fun getUseDeveloperSupport(): Boolean = BuildConfig.DEBUG

    override fun getJSBundleFile(): String? {
      val otaBundle = File(filesDir, "ota/index.android.bundle")
      return if (otaBundle.exists()) otaBundle.absolutePath else super.getJSBundleFile()
    }

    override val isNewArchEnabled: Boolean = BuildConfig.IS_NEW_ARCHITECTURE_ENABLED
    override val isHermesEnabled: Boolean = BuildConfig.IS_HERMES_ENABLED
  }

override val reactHost: ReactHost
  get() = getDefaultReactHost(applicationContext, reactNativeHost)
```

### 2. iOS (`AppDelegate.swift` — Bridgeless)
```swift
override func bundleURL() -> URL? {
#if DEBUG
  return RCTBundleURLProvider.sharedSettings().jsBundleURL(forBundleRoot: "index")
#else
  let docs = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask).first
  if let otaURL = docs?.appendingPathComponent("ota/main.jsbundle"),
     FileManager.default.fileExists(atPath: otaURL.path) {
    return otaURL
  }
  return Bundle.main.url(forResource: "main", withExtension: "jsbundle")
#endif
}
```

### 3. TypeScript Hook (`useOtaUpdater.ts`)
See the complete hook with **SHA-256 verification before staging**, **`.zip` extraction**, safe download progress handling, and **`/api/v1/updates/report` telemetry** in the in-app **SDK Guide** (`/docs?tab=sdk` or `/dashboard/sdk-guide`) and [docsContent.ts](src/features/docs/docsContent.ts).

---

## Security Architecture

1. **Multi-Tenant Isolation**:
   - `apps`, `releases`, `api_keys`, `deployment_keys`, and `analytics_events` are scoped by `ownerId` / `userId` in [firestore.rules](firestore.rules).
   - Every `/api/v1/apps/:appId/*` route runs `requireAuth` and `requireAppOwnership`, verifying `appData.ownerId === req.userId` and `releaseData.appId === appId`.
   - [storage.rules](storage.rules) restricts writes under `/bundles/{appId}/{releaseId}/{fileName}` to the owner of `apps/{appId}` and caps uploads at 100 MB.
2. **Hashed API Keys**:
   - Secret keys (`ota_live_sec_*`) are never stored in plaintext; `api_keys` documents are keyed by their SHA-256 digest and display only `keyPrefix` after creation.
3. **Client Bundle Integrity**:
   - Bundles are hashed with SHA-256 before upload (Web Crypto API) and verified on the mobile client against `bundleHash` before extracting or activating.

---

## License

Licensed under the [MIT License](LICENSE).

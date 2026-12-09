export function buildUpdateCheckCurl(baseUrl: string, deploymentKey = 'dep_prod_9934ea120d'): string {
  return `curl -X GET "${baseUrl}/api/v1/updates/check?deploymentKey=${deploymentKey}&appVersion=1.0.0&platform=android&currentHash=&deviceId=device-uuid-99"`;
}

export function buildPresignUploadCurl(baseUrl: string, apiKey = 'ota_live_sec_your_api_key'): string {
  return `curl -X POST "${baseUrl}/api/v1/apps/<APP_ID>/uploads/presign" \\
  -H "Authorization: Bearer ${apiKey}" \\
  -H "Content-Type: application/json" \\
  -d '{
    "fileName": "index.android.bundle.zip",
    "contentType": "application/zip"
  }'`;
}

export function buildPushReleaseCurl(baseUrl: string, apiKey = 'ota_live_sec_your_api_key'): string {
  return `curl -X POST "${baseUrl}/api/v1/apps/<APP_ID>/releases" \\
  -H "Authorization: Bearer ${apiKey}" \\
  -H "Content-Type: application/json" \\
  -d '{
    "environmentId": "production",
    "platform": "universal",
    "targetAppVersion": "^1.0.0",
    "isMandatory": true,
    "rolloutPercentage": 100,
    "releaseNotes": "Emergency fix for payment crash",
    "bundleUrl": "https://storage.googleapis.com/<BUCKET>/bundles/<APP_ID>/<REL_ID>/bundle.zip",
    "bundleHash": "3f786850e387550fdab836ed7e6dc881de23001b70e87038c0136221456c21cf",
    "bundleSize": 1542000,
    "bundleFileName": "bundle.zip"
  }'`;
}

export function buildRollbackCurl(baseUrl: string, apiKey = 'ota_live_sec_your_api_key'): string {
  return `curl -X POST "${baseUrl}/api/v1/apps/<APP_ID>/releases/<RELEASE_ID>/rollback" \\
  -H "Authorization: Bearer ${apiKey}"`;
}

export function buildCreateAppCurl(baseUrl: string, apiKey = 'ota_live_sec_your_api_key'): string {
  return `curl -X POST "${baseUrl}/api/v1/apps" \\
  -H "Authorization: Bearer ${apiKey}" \\
  -H "Content-Type: application/json" \\
  -d '{
    "name": "SuperRider",
    "basePackageName": "com.superrider.app",
    "platforms": ["android", "ios"],
    "environments": [
      { "name": "Development", "suffix": ".development" },
      { "name": "Staging", "suffix": ".staging" },
      { "name": "Production", "suffix": "" }
    ]
  }'`;
}

export const UPDATE_CHECK_RESPONSE_SAMPLE = `{
  "isAvailable": true,
  "updateId": "rel_shopsphere_v1_2_1",
  "downloadUrl": "https://storage.googleapis.com/.../bundle.zip",
  "bundleHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
  "bundleSize": 1845200,
  "isMandatory": true,
  "targetAppVersion": "^1.0.0",
  "releaseNotes": "Fixed checkout voucher bug and upgraded cart animation engine.",
  "fileName": "bundle.zip",
  "createdAt": 1733750000000
}`;

export function buildRnHookSnippet(baseUrl: string): string {
  return `// useOtaUpdater.ts (React Native 0.76+ New Architecture & Hermes compatible)
import { useEffect, useState } from 'react';
import { Alert, Platform } from 'react-native';
import DeviceInfo from 'react-native-device-info';
import RNFS from 'react-native-fs';
import { unzip } from 'react-native-zip-archive';
import { sha256 } from 'react-native-sha256';
import { Updates } from './nativeOtaBridge';

const API_BASE = '${baseUrl}/api/v1';

interface OtaOptions {
  deploymentKey: string;
}

export function useOtaUpdater({ deploymentKey }: OtaOptions) {
  const [status, setStatus] = useState<'idle' | 'checking' | 'downloading' | 'ready'>('idle');
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function checkAndApply() {
      try {
        setStatus('checking');
        const otaDir = \`\${RNFS.DocumentDirectoryPath}/ota\`;
        const hashPath = \`\${otaDir}/hash.txt\`;
        const appVersion = DeviceInfo.getVersion();
        const currentHash = (await RNFS.exists(hashPath))
          ? (await RNFS.readFile(hashPath, 'utf8')).trim()
          : '';
        const deviceId = await DeviceInfo.getUniqueId();

        const query = new URLSearchParams({
          deploymentKey,
          appVersion,
          platform: Platform.OS,
          currentHash,
          deviceId,
        });

        const res = await fetch(\`\${API_BASE}/updates/check?\${query.toString()}\`);
        if (!res.ok) {
          setStatus('idle');
          return;
        }
        const data = await res.json();

        if (!data.isAvailable || !data.downloadUrl || !data.bundleHash) {
          setStatus('idle');
          return;
        }

        if (cancelled) return;
        setStatus('downloading');
        await RNFS.mkdir(otaDir);

        const isZip = String(data.fileName || data.downloadUrl).toLowerCase().endsWith('.zip');
        const downloadDest = isZip ? \`\${otaDir}/pending.zip\` : \`\${otaDir}/pending.bundle\`;
        const finalBundleName = Platform.OS === 'android' ? 'index.android.bundle' : 'main.jsbundle';
        const finalBundlePath = \`\${otaDir}/\${finalBundleName}\`;

        const download = RNFS.downloadFile({
          fromUrl: data.downloadUrl,
          toFile: downloadDest,
          progress: (ev) => {
            if (ev.contentLength > 0) {
              setProgress(Math.min(100, Math.round((ev.bytesWritten / ev.contentLength) * 100)));
            }
          },
        });
        await download.promise;

        // Mandatory SHA-256 integrity verification before staging bundle
        const actualHash = (await sha256(downloadDest)).toLowerCase();
        if (actualHash !== String(data.bundleHash).toLowerCase()) {
          await RNFS.unlink(downloadDest).catch(() => undefined);
          await fetch(\`\${API_BASE}/updates/report\`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              releaseId: data.updateId,
              event: 'failed_rollback',
              platform: Platform.OS,
              deviceId,
              appVersion,
              errorMessage: 'SHA-256 verification failed',
            }),
          }).catch(() => undefined);
          setStatus('idle');
          return;
        }

        if (isZip) {
          await unzip(downloadDest, otaDir);
          await RNFS.unlink(downloadDest).catch(() => undefined);
        } else {
          await RNFS.moveFile(downloadDest, finalBundlePath);
        }

        await RNFS.writeFile(hashPath, actualHash, 'utf8');
        await fetch(\`\${API_BASE}/updates/report\`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            releaseId: data.updateId,
            event: 'applied',
            platform: Platform.OS,
            deviceId,
            appVersion,
          }),
        }).catch(() => undefined);

        setStatus('ready');
        if (data.isMandatory) {
          Alert.alert('Update Ready', 'A required update has been installed.', [
            { text: 'Restart Now', onPress: () => Updates.reload() },
          ]);
        }
      } catch (err) {
        console.warn('AirOTA check failed:', err);
        setStatus('idle');
      }
    }

    void checkAndApply();
    return () => {
      cancelled = true;
    };
  }, [deploymentKey]);

  return { status, progress, reload: () => Updates.reload() };
}`;
}

export const RN_ANDROID_KT_SNIPPET = `// android/app/src/main/java/com/yourapp/MainApplication.kt (RN 0.76+ New Architecture)
package com.yourapp

import android.app.Application
import com.facebook.react.PackageList
import com.facebook.react.ReactApplication
import com.facebook.react.ReactHost
import com.facebook.react.ReactNativeHost
import com.facebook.react.ReactPackage
import com.facebook.react.defaults.DefaultNewArchitectureEntryPoint.load
import com.facebook.react.defaults.DefaultReactHost.getDefaultReactHost
import com.facebook.react.defaults.DefaultReactNativeHost
import com.facebook.react.soloader.OpenSourceMergedSoMapping
import com.facebook.soloader.SoLoader
import java.io.File

class MainApplication : Application(), ReactApplication {

  override val reactNativeHost: ReactNativeHost =
    object : DefaultReactNativeHost(this) {
      override fun getPackages(): List<ReactPackage> = PackageList(this).packages
      override fun getJSMainModuleName(): String = "index"
      override fun getUseDeveloperSupport(): Boolean = BuildConfig.DEBUG

      // Override bundle path for OTA updates (JS or Hermes .hbc compiled with matching RN version)
      override fun getJSBundleFile(): String? {
        val otaBundle = File(filesDir, "ota/index.android.bundle")
        return if (otaBundle.exists()) otaBundle.absolutePath else super.getJSBundleFile()
      }

      override val isNewArchEnabled: Boolean = BuildConfig.IS_NEW_ARCHITECTURE_ENABLED
      override val isHermesEnabled: Boolean = BuildConfig.IS_HERMES_ENABLED
    }

  override val reactHost: ReactHost
    get() = getDefaultReactHost(applicationContext, reactNativeHost)

  override fun onCreate() {
    super.onCreate()
    SoLoader.init(this, OpenSourceMergedSoMapping)
    if (BuildConfig.IS_NEW_ARCHITECTURE_ENABLED) {
      load()
    }
  }
}`;

export const RN_IOS_SWIFT_SNIPPET = `// ios/YourApp/AppDelegate.swift (RN 0.76+ / Bridgeless)
import UIKit
import React
import React_RCTAppDelegate

@main
class AppDelegate: RCTAppDelegate {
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
}`;

export const RN_CLI_CICD_SNIPPET = `# 1. Bundle with Hermes parity matching your native binary's React Native version
npx react-native bundle \\
  --platform android \\
  --dev false \\
  --entry-file index.js \\
  --bundle-output ./dist/index.android.bundle \\
  --assets-dest ./dist

# 2. Zip bundle + assets & compute SHA-256
(cd dist && zip -r ../bundle.zip .)
BUNDLE_HASH=$(sha256sum bundle.zip | awk '{print $1}')
BUNDLE_SIZE=$(wc -c < bundle.zip)

# 3. Request short-lived signed GCS upload URL using your User API Key
PRESIGN=$(curl -s -X POST "https://YOUR_DOMAIN/api/v1/apps/$APP_ID/uploads/presign" \\
  -H "Authorization: Bearer $OTA_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"fileName":"bundle.zip","contentType":"application/zip"}')

UPLOAD_URL=$(echo "$PRESIGN" | jq -r '.uploadUrl')
PUBLIC_URL=$(echo "$PRESIGN" | jq -r '.publicUrl')

# 4. Upload bundle directly to Cloud Storage
curl -X PUT "$UPLOAD_URL" -H "Content-Type: application/zip" --upload-file bundle.zip

# 5. Publish the release metadata
curl -X POST "https://YOUR_DOMAIN/api/v1/apps/$APP_ID/releases" \\
  -H "Authorization: Bearer $OTA_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d "{
    \\"environmentId\\": \\"production\\",
    \\"platform\\": \\"android\\",
    \\"targetAppVersion\\": \\"^1.0.0\\",
    \\"isMandatory\\": true,
    \\"rolloutPercentage\\": 25,
    \\"releaseNotes\\": \\"Release $GITHUB_SHA\\",
    \\"bundleUrl\\": \\"$PUBLIC_URL\\",
    \\"bundleHash\\": \\"$BUNDLE_HASH\\",
    \\"bundleSize\\": $BUNDLE_SIZE,
    \\"bundleFileName\\": \\"bundle.zip\\"
  }"`;

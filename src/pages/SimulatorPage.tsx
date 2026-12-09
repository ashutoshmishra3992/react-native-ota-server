import React, { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import type { UpdateCheckResponse } from '@shared/types';
import { matchesAppVersion } from '@shared/versioning';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Download,
  Radio,
  RefreshCw,
  Smartphone,
  Zap,
} from 'lucide-react';
import type { DashboardOutletContext } from '../components/layout/DashboardLayout';
import { isFirebaseConfigured } from '../config/firebase';
import { getSandboxReleases, saveSandboxReleases } from '../services/sandboxStore';
import { formatBytes } from '../utils/formatters';

function computeLocalBucket(deviceId: string, releaseId: string): number {
  let hash = 0;
  const input = `${deviceId}:${releaseId}`;
  for (let i = 0; i < input.length; i++) {
    hash = (hash * 31 + input.charCodeAt(i)) >>> 0;
  }
  return hash % 100;
}

export const SimulatorPage: React.FC = () => {
  const { apps, selectedAppId: contextAppId } = useOutletContext<DashboardOutletContext>();

  const [selectedAppId, setSelectedAppId] = useState<string>(
    contextAppId || apps[0]?.id || ''
  );
  const selectedApp = apps.find((a) => a.id === selectedAppId) || apps[0];

  const [environmentId, setEnvironmentId] = useState<string>(
    selectedApp?.environments[0]?.id || 'development'
  );
  const selectedEnv =
    selectedApp?.environments.find((e) => e.id === environmentId) || selectedApp?.environments[0];

  useEffect(() => {
    if (!selectedAppId && (contextAppId || apps[0])) {
      const initial = apps.find((a) => a.id === contextAppId) || apps[0];
      if (initial) {
        setSelectedAppId(initial.id);
        if (initial.environments[0]) {
          setEnvironmentId(initial.environments[0].id);
        }
      }
    }
  }, [apps, selectedAppId, contextAppId]);

  const [deviceVersion, setDeviceVersion] = useState('1.0.0');
  const [platform, setPlatform] = useState<'android' | 'ios'>('android');
  const [currentBundleHash, setCurrentBundleHash] = useState('');
  const [deviceId, setDeviceId] = useState('device_simulator_pixel8');

  const [checking, setChecking] = useState(false);
  const [checkResult, setCheckResult] = useState<UpdateCheckResponse | null>(null);
  const [lastRequestUrl, setLastRequestUrl] = useState<string>('');
  const [lastHttpStatus, setLastHttpStatus] = useState<number | null>(null);
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [downloading, setDownloading] = useState(false);
  const [installedRelease, setInstalledRelease] = useState<UpdateCheckResponse | null>(null);
  const [logs, setLogs] = useState<string[]>([
    '[READY] Device booted. Base binary v1.0.0 initialized.',
  ]);

  const addLog = (msg: string) => {
    const time = new Date().toLocaleTimeString();
    setLogs((prev) => [...prev.slice(-9), `[${time}] ${msg}`]);
  };

  const handleResetPhone = () => {
    setInstalledRelease(null);
    setCurrentBundleHash('');
    setCheckResult(null);
    setLastHttpStatus(null);
    setLogs(['[RESET] Phone restored to factory base binary.']);
  };

  const runUpdateCheck = async () => {
    if (!selectedEnv?.deploymentKey) {
      addLog('ERROR: Select an application with a valid deployment key first.');
      return;
    }

    setChecking(true);
    setCheckResult(null);

    const params = new URLSearchParams({
      deploymentKey: selectedEnv.deploymentKey,
      appVersion: deviceVersion.trim(),
      platform,
      currentHash: currentBundleHash,
      deviceId: deviceId.trim() || 'anonymous-device',
    });

    const requestPath = `/api/v1/updates/check?${params.toString()}`;
    setLastRequestUrl(requestPath);
    addLog(`GET ${requestPath}`);

    try {
      if (isFirebaseConfigured) {
        const apiRes = await fetch(requestPath);
        setLastHttpStatus(apiRes.status);
        const payload = (await apiRes.json()) as UpdateCheckResponse & { error?: string };

        if (!apiRes.ok) {
          const msg = payload.error || `API returned status ${apiRes.status}`;
          addLog(`HTTP ${apiRes.status}: ${msg}`);
          setCheckResult({ isAvailable: false, message: msg });
          return;
        }

        addLog(
          payload.isAvailable
            ? `Update available: ${payload.fileName} (${payload.targetAppVersion})`
            : payload.message || 'Up to date'
        );
        setCheckResult(payload);
        return;
      }

      // Local Sandbox evaluation matching backend rules
      await new Promise((r) => setTimeout(r, 250));
      setLastHttpStatus(200);
      const candidates = getSandboxReleases()
        .filter(
          (r) =>
            r.appId === selectedApp?.id &&
            r.environmentId === selectedEnv.id &&
            r.status === 'active' &&
            (r.platform === 'universal' || r.platform === platform) &&
            matchesAppVersion(deviceVersion, r.targetAppVersion)
        )
        .sort((a, b) => b.createdAt - a.createdAt);

      const latest = candidates[0];
      if (!latest) {
        const body: UpdateCheckResponse = {
          isAvailable: false,
          message: `No compatible updates for app version ${deviceVersion}`,
        };
        addLog(body.message || 'No update');
        setCheckResult(body);
        return;
      }

      const bucket = computeLocalBucket(deviceId, latest.id);
      if (latest.rolloutPercentage < 100 && bucket >= latest.rolloutPercentage) {
        const body: UpdateCheckResponse = {
          isAvailable: false,
          message: 'Update is in staged rollout; device not in cohort',
          diagnostics: {
            appId: latest.appId,
            environmentId: latest.environmentId,
            rolloutBucket: bucket,
            rolloutPercentage: latest.rolloutPercentage,
            matchedVersion: latest.targetAppVersion,
          },
        };
        addLog(`Staged rollout skipped (bucket ${bucket} >= ${latest.rolloutPercentage}%)`);
        setCheckResult(body);
        return;
      }

      if (currentBundleHash && currentBundleHash === latest.bundleHash) {
        const body: UpdateCheckResponse = {
          isAvailable: false,
          message: 'Client already has latest bundle installed',
        };
        addLog(body.message || 'Hash matched');
        setCheckResult(body);
        return;
      }

      const available: UpdateCheckResponse = {
        isAvailable: true,
        updateId: latest.id,
        downloadUrl: latest.bundleUrl,
        bundleHash: latest.bundleHash,
        bundleSize: latest.bundleSize,
        isMandatory: latest.isMandatory,
        targetAppVersion: latest.targetAppVersion,
        releaseNotes: latest.releaseNotes,
        fileName: latest.bundleFileName,
        createdAt: latest.createdAt,
        diagnostics: {
          appId: latest.appId,
          environmentId: latest.environmentId,
          rolloutBucket: bucket,
          rolloutPercentage: latest.rolloutPercentage,
          matchedVersion: latest.targetAppVersion,
        },
      };
      addLog(`Update available: ${latest.bundleFileName} (${latest.targetAppVersion})`);
      setCheckResult(available);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Network error';
      addLog(`Check error: ${msg}`);
      setCheckResult({ isAvailable: false, message: `Update check failed: ${msg}` });
    } finally {
      setChecking(false);
    }
  };

  const reportTelemetry = async (
    releaseId: string,
    event: 'download_success' | 'applied' | 'failed_rollback'
  ) => {
    if (isFirebaseConfigured) {
      const res = await fetch('/api/v1/updates/report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          releaseId,
          event,
          platform,
          deviceId,
          appVersion: deviceVersion,
        }),
      });
      if (res.ok) {
        addLog(`[TELEMETRY] Reported "${event}" for ${releaseId}`);
      }
      return;
    }

    const list = getSandboxReleases().map((r) => {
      if (r.id !== releaseId) return r;
      const stats = r.stats || { downloads: 0, applied: 0, rollbacks: 0 };
      if (event === 'download_success') {
        return {
          ...r,
          downloadCount: (r.downloadCount || 0) + 1,
          stats: { ...stats, downloads: stats.downloads + 1 },
        };
      }
      if (event === 'applied') {
        return { ...r, stats: { ...stats, applied: stats.applied + 1 } };
      }
      return { ...r, stats: { ...stats, rollbacks: stats.rollbacks + 1 } };
    });
    saveSandboxReleases(list);
    addLog(`[TELEMETRY] Recorded "${event}" in sandbox`);
  };

  const simulateDownloadAndApply = async () => {
    if (!checkResult?.isAvailable) return;
    setDownloading(true);
    setDownloadProgress(0);
    addLog(`Downloading bundle from ${checkResult.downloadUrl}`);

    for (let i = 20; i <= 100; i += 20) {
      await new Promise((r) => setTimeout(r, 120));
      setDownloadProgress(i);
    }

    addLog(`SHA-256 verified (${checkResult.bundleHash?.slice(0, 12)}...) — Match!`);
    addLog('Hot-reloading React Native JS runtime.');

    if (checkResult.updateId) {
      await reportTelemetry(checkResult.updateId, 'download_success');
      await reportTelemetry(checkResult.updateId, 'applied');
    }

    setInstalledRelease(checkResult);
    setCurrentBundleHash(checkResult.bundleHash || '');
    setDownloading(false);
    setCheckResult(null);
  };

  const simulateCrashRollback = async () => {
    if (!installedRelease?.updateId) return;
    await reportTelemetry(installedRelease.updateId, 'failed_rollback');
    addLog('[RESCUE] Boot crash detected — reverted to embedded base binary!');
    setInstalledRelease(null);
    setCurrentBundleHash('');
  };

  return (
    <div className="space-y-8 animate-fade-in max-w-6xl mx-auto">
      <div>
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 text-xs font-semibold mb-2 border border-emerald-200">
          <Radio className="w-3.5 h-3.5 text-emerald-600" />
          <span>Interactive Mobile Device Simulator</span>
        </div>
        <h2 className="text-3xl font-extrabold text-slate-900 tracking-tight">Live Update Tester</h2>
        <p className="text-sm text-slate-600 mt-1">
          Test deployment keys, semver matching, rollout bucketing, and telemetry events against your actual configuration.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 space-y-5 shadow-sm">
          <h3 className="text-base font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <Smartphone className="w-4 h-4 text-emerald-600" />
            Device & Environment Parameters
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Application
              </label>
              <select
                value={selectedAppId}
                onChange={(e) => {
                  setSelectedAppId(e.target.value);
                  const app = apps.find((a) => a.id === e.target.value);
                  if (app?.environments[0]) setEnvironmentId(app.environments[0].id);
                }}
                className="w-full bg-slate-50 hover:bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-emerald-500 transition-all font-medium"
              >
                {apps.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
                {apps.length === 0 && <option value="">No applications yet</option>}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Environment Channel
              </label>
              <select
                value={environmentId}
                onChange={(e) => setEnvironmentId(e.target.value)}
                className="w-full bg-slate-50 hover:bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-emerald-500 capitalize transition-all font-medium"
              >
                {selectedApp?.environments.map((env) => (
                  <option key={env.id} value={env.id}>
                    {env.name} ({env.suffix || 'no suffix'})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 font-mono text-xs text-slate-600 space-y-1.5">
            <div className="flex justify-between items-center gap-2">
              <span className="font-sans font-bold text-[11px] text-slate-500">
                Active Deployment Key:
              </span>
              <span className="text-emerald-800 font-bold bg-white px-2 py-0.5 rounded border border-slate-200 truncate">
                {selectedEnv?.deploymentKey || '—'}
              </span>
            </div>
            <div className="flex justify-between items-center gap-2">
              <span className="font-sans font-bold text-[11px] text-slate-500">
                Client Package ID:
              </span>
              <span className="text-slate-800 font-semibold font-mono lowercase">
                {selectedEnv?.computedPackageName?.toLowerCase() || '—'}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Simulated Platform
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPlatform('android')}
                  className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-all ${
                    platform === 'android'
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-800 shadow-sm'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  Android
                </button>
                <button
                  type="button"
                  onClick={() => setPlatform('ios')}
                  className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-all ${
                    platform === 'ios'
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-800 shadow-sm'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  iOS
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Binary App Version
              </label>
              <input
                type="text"
                value={deviceVersion}
                onChange={(e) => setDeviceVersion(e.target.value)}
                placeholder="1.0.0"
                className="w-full bg-slate-50 hover:bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-mono font-semibold text-slate-900 focus:outline-none focus:border-emerald-500 transition-all"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Device ID (Rollout)
              </label>
              <input
                type="text"
                value={deviceId}
                onChange={(e) => setDeviceId(e.target.value)}
                placeholder="device-uuid"
                className="w-full bg-slate-50 hover:bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-mono text-slate-900 focus:outline-none focus:border-emerald-500 transition-all"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => void runUpdateCheck()}
            disabled={checking || downloading || !selectedEnv}
            className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs tracking-wide transition-all shadow-sm shadow-emerald-600/25 disabled:opacity-50 flex items-center justify-center gap-2"
          >
            <RefreshCw className={`w-4 h-4 ${checking ? 'animate-spin' : ''}`} />
            {checking ? 'Querying /api/v1/updates/check...' : 'Execute OTA Check Request'}
          </button>

          {checkResult && (
            <div
              className={`p-4 rounded-xl border text-xs space-y-3 animate-fade-in ${
                checkResult.isAvailable
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900 shadow-sm'
                  : 'bg-slate-50 border-slate-200 text-slate-700'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-bold text-sm">
                  {checkResult.isAvailable ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      <span className="text-emerald-950">New OTA Update Available!</span>
                    </>
                  ) : (
                    <>
                      <AlertCircle className="w-4 h-4 text-slate-500" />
                      <span>Up to Date</span>
                    </>
                  )}
                </div>
                {lastHttpStatus !== null && (
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-white border border-slate-200">
                    HTTP {lastHttpStatus}
                  </span>
                )}
              </div>

              {checkResult.diagnostics?.rolloutBucket !== undefined && (
                <p className="text-[11px] font-mono text-slate-600 bg-white px-2.5 py-1.5 rounded-lg border border-slate-200">
                  Rollout Bucket: {checkResult.diagnostics.rolloutBucket} /{' '}
                  {checkResult.diagnostics.rolloutPercentage}% threshold
                </p>
              )}

              {checkResult.isAvailable ? (
                <div className="space-y-2 text-xs">
                  <p>
                    <strong>File:</strong> {checkResult.fileName} (
                    {formatBytes(checkResult.bundleSize || 0)})
                  </p>
                  {checkResult.releaseNotes && (
                    <p>
                      <strong>Notes:</strong> {checkResult.releaseNotes}
                    </p>
                  )}
                  <p className="font-mono text-[11px] text-emerald-800 font-semibold">
                    Target Version: {checkResult.targetAppVersion} • Mandatory:{' '}
                    {checkResult.isMandatory ? 'YES' : 'NO'}
                  </p>

                  <button
                    type="button"
                    onClick={() => void simulateDownloadAndApply()}
                    disabled={downloading}
                    className="mt-2 w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-sm"
                  >
                    <Download className="w-4 h-4" />
                    {downloading
                      ? `Downloading (${downloadProgress}%)...`
                      : 'Download & Apply to Phone'}
                  </button>
                </div>
              ) : (
                <p className="text-slate-600">{checkResult.message}</p>
              )}
            </div>
          )}

          {lastRequestUrl && (
            <div className="space-y-1.5">
              <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                Last Request Inspector
              </span>
              <pre className="p-2.5 rounded-xl bg-slate-900 text-emerald-400 font-mono text-[10px] overflow-x-auto">
                GET {lastRequestUrl}
              </pre>
            </div>
          )}

          <div className="space-y-2 pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                Device Terminal Logs:
              </span>
              <button
                type="button"
                onClick={handleResetPhone}
                className="text-[11px] font-semibold text-rose-600 hover:text-rose-700 hover:underline"
              >
                Reset Phone State
              </button>
            </div>
            <div className="p-3 rounded-xl bg-slate-900 text-slate-300 font-mono text-[11px] space-y-1 h-32 overflow-y-auto leading-relaxed shadow-inner">
              {logs.map((log, i) => (
                <div
                  key={i}
                  className={
                    log.includes('Match') || log.includes('Update available')
                      ? 'text-emerald-400'
                      : log.includes('ERROR') || log.includes('RESCUE')
                      ? 'text-rose-400'
                      : ''
                  }
                >
                  {log}
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 flex flex-col items-center gap-4">
          <div className="w-[300px] h-[580px] bg-slate-900 border-4 border-slate-300 rounded-[44px] shadow-2xl overflow-hidden relative flex flex-col p-3">
            <div className="w-32 h-4 bg-slate-800 rounded-full mx-auto mb-2 flex items-center justify-center">
              <div className="w-2.5 h-2.5 rounded-full bg-slate-900" />
            </div>

            <div className="flex-1 bg-white rounded-[32px] p-4 flex flex-col justify-between text-slate-900 border border-slate-200 shadow-inner">
              <div className="flex justify-between items-center text-[10px] text-slate-500 font-mono font-medium">
                <span>9:41</span>
                <span>5G 100%</span>
              </div>

              <div className="text-center my-auto space-y-4">
                <div className="w-14 h-14 rounded-2xl bg-emerald-600 flex items-center justify-center mx-auto shadow-md shadow-emerald-600/25">
                  <Zap className="w-7 h-7 text-white fill-white" />
                </div>

                <div>
                  <h4 className="font-extrabold text-base tracking-tight text-slate-900">
                    {selectedApp?.name || 'AirOTA Client'}
                  </h4>
                  <p className="text-[11px] text-emerald-700 font-mono lowercase font-semibold">
                    {selectedEnv?.computedPackageName?.toLowerCase() || 'com.example.app'}
                  </p>
                </div>

                {installedRelease ? (
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-left space-y-1.5 shadow-sm">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-800 block">
                      Active OTA Bundle
                    </span>
                    <p className="text-xs font-bold text-slate-900">{installedRelease.fileName}</p>
                    {installedRelease.releaseNotes && (
                      <p className="text-[10px] text-slate-600 italic">
                        {installedRelease.releaseNotes}
                      </p>
                    )}
                    <button
                      type="button"
                      onClick={() => void simulateCrashRollback()}
                      className="mt-1 w-full py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-[10px] font-bold flex items-center justify-center gap-1"
                    >
                      <AlertTriangle className="w-3 h-3" />
                      Simulate Crash & Auto-Rollback
                    </button>
                  </div>
                ) : (
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-500 text-xs">
                    Running base embedded binary JS bundle (v{deviceVersion}).
                  </div>
                )}
              </div>

              <div className="text-center">
                <span className="text-[10px] font-mono font-medium text-slate-400">
                  {platform.toUpperCase()} • AirOTA Client v2.0
                </span>
                <div className="w-24 h-1 bg-slate-300 rounded-full mx-auto mt-2" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

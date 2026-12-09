import React, { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import type { UpdateCheckResponse } from '@shared/types';
import { matchesAppVersion } from '@shared/versioning';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Download,
  RefreshCw,
  Zap,
} from 'lucide-react';
import type { DashboardOutletContext } from '../components/layout/DashboardLayout';
import { isFirebaseConfigured } from '../config/firebase';
import { getSandboxReleases, saveSandboxReleases } from '../services/sandboxStore';
import { formatBytes } from '../utils/formatters';
import { EASE_EXPO, PageTransition, SPRING_SNAPPY } from '../components/motion/MotionPrimitives';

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

  const [selectedAppId, setSelectedAppId] = useState<string>(contextAppId || apps[0]?.id || '');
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

      await new Promise((r) => setTimeout(r, 200));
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
      await new Promise((r) => setTimeout(r, 100));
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
    <PageTransition className="space-y-6">
      <div>
        <h2 className="text-xl sm:text-2xl font-bold text-zinc-950 tracking-tight">
          Live Update Tester
        </h2>
        <p className="text-xs text-zinc-500 mt-0.5">
          Test deployment keys, semver matching, rollout buckets, and telemetry in real time.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 bg-white border border-zinc-200/90 rounded-2xl p-4 sm:p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">Application</label>
              <select
                value={selectedAppId}
                onChange={(e) => {
                  setSelectedAppId(e.target.value);
                  const app = apps.find((a) => a.id === e.target.value);
                  if (app?.environments[0]) setEnvironmentId(app.environments[0].id);
                }}
                className="w-full bg-zinc-50 focus:bg-white border border-zinc-200 rounded-xl px-3 py-2 text-xs text-zinc-950 focus:outline-none focus:border-zinc-900 font-medium"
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
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                Environment Channel
              </label>
              <select
                value={environmentId}
                onChange={(e) => setEnvironmentId(e.target.value)}
                className="w-full bg-zinc-50 focus:bg-white border border-zinc-200 rounded-xl px-3 py-2 text-xs text-zinc-950 focus:outline-none focus:border-zinc-900 capitalize font-medium"
              >
                {selectedApp?.environments.map((env) => (
                  <option key={env.id} value={env.id}>
                    {env.name} ({env.suffix || 'root'})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-[#FAFAFA] border border-zinc-200/80 font-mono text-[11px] text-zinc-600 space-y-1">
            <div className="flex justify-between items-center gap-2">
              <span className="font-sans text-zinc-400">Deployment Key:</span>
              <span className="text-emerald-700 font-medium truncate">
                {selectedEnv?.deploymentKey || '—'}
              </span>
            </div>
            <div className="flex justify-between items-center gap-2">
              <span className="font-sans text-zinc-400">Package ID:</span>
              <span className="text-zinc-900 lowercase truncate">
                {selectedEnv?.computedPackageName?.toLowerCase() || '—'}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">Platform</label>
              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-zinc-100">
                {(['android', 'ios'] as const).map((p) => {
                  const active = platform === p;
                  return (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setPlatform(p)}
                      className={`relative py-1.5 rounded-lg text-xs font-medium capitalize z-10 transition-colors ${
                        active ? 'text-zinc-950' : 'text-zinc-500'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="sim-platform-pill"
                          transition={SPRING_SNAPPY}
                          className="absolute inset-0 rounded-lg bg-white shadow-sm -z-10"
                        />
                      )}
                      {p === 'ios' ? 'iOS' : 'Android'}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                Binary Version
              </label>
              <input
                type="text"
                value={deviceVersion}
                onChange={(e) => setDeviceVersion(e.target.value)}
                placeholder="1.0.0"
                className="w-full bg-zinc-50 focus:bg-white border border-zinc-200 rounded-xl px-3 py-2 text-xs font-mono font-semibold text-zinc-950 focus:outline-none focus:border-zinc-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">Device ID</label>
              <input
                type="text"
                value={deviceId}
                onChange={(e) => setDeviceId(e.target.value)}
                placeholder="device-uuid"
                className="w-full bg-zinc-50 focus:bg-white border border-zinc-200 rounded-xl px-3 py-2 text-xs font-mono text-zinc-950 focus:outline-none focus:border-zinc-900"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => void runUpdateCheck()}
            disabled={checking || downloading || !selectedEnv}
            className="w-full py-2.5 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white font-medium text-xs transition-colors disabled:opacity-40 flex items-center justify-center gap-2"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`} />
            {checking ? 'Checking...' : 'Execute OTA Check Request'}
          </button>

          <AnimatePresence>
            {checkResult && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.18, ease: EASE_EXPO }}
                className={`p-4 rounded-xl border text-xs space-y-2.5 ${
                  checkResult.isAvailable
                    ? 'bg-emerald-50/70 border-emerald-200 text-zinc-900'
                    : 'bg-[#FAFAFA] border-zinc-200 text-zinc-700'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-semibold">
                    {checkResult.isAvailable ? (
                      <>
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        <span>New OTA Update Available!</span>
                      </>
                    ) : (
                      <>
                        <AlertCircle className="w-4 h-4 text-zinc-400" />
                        <span>Up to Date</span>
                      </>
                    )}
                  </div>
                  {lastHttpStatus !== null && (
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-white border border-zinc-200">
                      HTTP {lastHttpStatus}
                    </span>
                  )}
                </div>

                {checkResult.diagnostics?.rolloutBucket !== undefined && (
                  <p className="text-[11px] font-mono text-zinc-600 bg-white px-2.5 py-1 rounded-lg border border-zinc-200">
                    Bucket {checkResult.diagnostics.rolloutBucket} /{' '}
                    {checkResult.diagnostics.rolloutPercentage}% threshold
                  </p>
                )}

                {checkResult.isAvailable ? (
                  <div className="space-y-2">
                    <p className="text-zinc-700">
                      <strong>{checkResult.fileName}</strong> (
                      {formatBytes(checkResult.bundleSize || 0)}) • Target{' '}
                      <span className="font-mono">{checkResult.targetAppVersion}</span>
                    </p>
                    {checkResult.releaseNotes && (
                      <p className="text-zinc-500">{checkResult.releaseNotes}</p>
                    )}

                    <button
                      type="button"
                      onClick={() => void simulateDownloadAndApply()}
                      disabled={downloading}
                      className="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-medium text-xs flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" />
                      {downloading
                        ? `Downloading (${downloadProgress}%)...`
                        : 'Download & Apply to Phone'}
                    </button>
                  </div>
                ) : (
                  <p className="text-zinc-500">{checkResult.message}</p>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          {lastRequestUrl && (
            <pre className="p-2.5 rounded-xl bg-zinc-950 text-emerald-400 font-mono text-[10px] overflow-x-auto">
              GET {lastRequestUrl}
            </pre>
          )}

          <div className="space-y-1.5 pt-2 border-t border-zinc-100">
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase font-semibold text-zinc-400 tracking-wider">
                Terminal Logs
              </span>
              <button
                type="button"
                onClick={handleResetPhone}
                className="text-[11px] font-medium text-rose-600 hover:underline"
              >
                Reset Phone
              </button>
            </div>
            <div className="p-3 rounded-xl bg-zinc-950 text-zinc-300 font-mono text-[11px] space-y-1 h-28 overflow-y-auto leading-relaxed">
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

        {/* Responsive Virtual Device Frame */}
        <div className="lg:col-span-5 flex justify-center">
          <div className="w-full max-w-[285px] min-h-[460px] sm:h-[530px] bg-zinc-950 border-4 border-zinc-200 rounded-[40px] shadow-xl overflow-hidden flex flex-col p-2.5">
            <div className="w-24 h-4 bg-zinc-900 rounded-full mx-auto mb-2 flex items-center justify-center">
              <div className="w-2 h-2 rounded-full bg-zinc-800" />
            </div>

            <div className="flex-1 bg-white rounded-[30px] p-4 flex flex-col justify-between text-zinc-950 border border-zinc-200">
              <div className="flex justify-between items-center text-[10px] text-zinc-400 font-mono">
                <span>9:41</span>
                <span>5G</span>
              </div>

              <div className="text-center my-auto space-y-3.5">
                <div className="w-12 h-12 rounded-2xl bg-zinc-950 flex items-center justify-center mx-auto">
                  <Zap className="w-6 h-6 text-white fill-white" />
                </div>

                <div>
                  <h4 className="font-semibold text-sm tracking-tight text-zinc-950">
                    {selectedApp?.name || 'AirOTA Client'}
                  </h4>
                  <p className="text-[11px] text-emerald-700 font-mono lowercase">
                    {selectedEnv?.computedPackageName?.toLowerCase() || 'com.example.app'}
                  </p>
                </div>

                <AnimatePresence mode="wait">
                  {installedRelease ? (
                    <motion.div
                      key="ota-active"
                      initial={{ opacity: 0, scale: 0.96 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.96 }}
                      transition={{ duration: 0.18, ease: EASE_EXPO }}
                      className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-left space-y-1.5"
                    >
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-800 block">
                        Active OTA Bundle
                      </span>
                      <p className="text-xs font-semibold text-zinc-950 truncate">
                        {installedRelease.fileName}
                      </p>
                      {installedRelease.releaseNotes && (
                        <p className="text-[10px] text-zinc-600 line-clamp-2">
                          {installedRelease.releaseNotes}
                        </p>
                      )}
                      <button
                        type="button"
                        onClick={() => void simulateCrashRollback()}
                        className="mt-1 w-full py-1.5 rounded-lg bg-white hover:bg-rose-50 border border-rose-200 text-rose-600 text-[10px] font-semibold flex items-center justify-center gap-1 transition-colors"
                      >
                        <AlertTriangle className="w-3 h-3" />
                        Simulate Crash &amp; Auto-Rollback
                      </button>
                    </motion.div>
                  ) : (
                    <motion.div
                      key="base-binary"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="p-3 rounded-xl bg-[#FAFAFA] border border-zinc-200 text-zinc-500 text-xs"
                    >
                      Running base embedded binary JS bundle (v{deviceVersion}).
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <div className="text-center">
                <span className="text-[10px] font-mono text-zinc-400">
                  {platform.toUpperCase()} • AirOTA v2.0
                </span>
                <div className="w-20 h-1 bg-zinc-200 rounded-full mx-auto mt-2" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </PageTransition>
  );
};

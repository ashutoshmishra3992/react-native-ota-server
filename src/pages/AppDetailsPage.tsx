import React, { useCallback, useEffect, useState } from 'react';
import { Link, useOutletContext, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import type { AppModel, ReleaseModel } from '@shared/types';
import { ArrowLeft, Check, Copy, Plus, RefreshCw, RotateCcw, UploadCloud } from 'lucide-react';
import { addEnvironment, fetchAppById, rotateEnvironmentKey } from '../services/appsService';
import { fetchReleases, rollbackRelease } from '../services/releasesService';
import { formatBytes } from '../utils/formatters';
import { useAuth } from '../context/AuthContext';
import { useConfirm } from '../components/ui/ConfirmDialogProvider';
import { useToast } from '../components/ui/ToastProvider';
import type { DashboardOutletContext } from '../components/layout/DashboardLayout';
import { EASE_EXPO, PageTransition } from '../components/motion/MotionPrimitives';
import { NewReleaseModal } from './NewReleaseModal';

export const AppDetailsPage: React.FC = () => {
  const { appId } = useParams<{ appId: string }>();
  const { user } = useAuth();
  const { refreshApps } = useOutletContext<DashboardOutletContext>();
  const { confirmAction } = useConfirm();
  const { showToast } = useToast();

  const [app, setApp] = useState<AppModel | null>(null);
  const [releases, setReleases] = useState<ReleaseModel[]>([]);
  const [loading, setLoading] = useState(true);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [isNewReleaseOpen, setIsNewReleaseOpen] = useState(false);

  const [showAddEnv, setShowAddEnv] = useState(false);
  const [newEnvName, setNewEnvName] = useState('');
  const [newEnvSuffix, setNewEnvSuffix] = useState('');

  const loadData = useCallback(async () => {
    if (!appId || !user) return;
    setLoading(true);
    try {
      const [appData, releasesData] = await Promise.all([
        fetchAppById(appId, user.uid),
        fetchReleases(user.uid, appId),
      ]);
      setApp(appData);
      setReleases(releasesData);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load application details.', 'error');
    } finally {
      setLoading(false);
    }
  }, [appId, user, showToast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleCopy = async (key: string) => {
    try {
      await navigator.clipboard.writeText(key);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      showToast('Clipboard access denied.', 'error');
    }
  };

  const handleAddEnv = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!appId || !newEnvName.trim() || !user) return;
    try {
      await addEnvironment(appId, newEnvName.trim(), newEnvSuffix.trim().toLowerCase(), user.uid);
      setNewEnvName('');
      setNewEnvSuffix('');
      setShowAddEnv(false);
      showToast('Environment added.', 'success');
      await Promise.all([loadData(), refreshApps()]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to add environment.', 'error');
    }
  };

  const handleRotateKey = async (envId: string, envName: string) => {
    if (!appId || !user) return;
    const confirmed = await confirmAction({
      title: `Rotate "${envName}" Deployment Key?`,
      description:
        'Devices still pointing to the old deployment key will receive 404 until updated.',
      confirmLabel: 'Rotate Key',
      tone: 'warning',
    });
    if (!confirmed) return;

    try {
      await rotateEnvironmentKey(appId, envId, user.uid);
      showToast(`Rotated deployment key for ${envName}.`, 'success');
      await Promise.all([loadData(), refreshApps()]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to rotate key.', 'error');
    }
  };

  const handleRollback = async (release: ReleaseModel) => {
    if (!appId || !user) return;

    const priorSamePlatform = releases
      .filter(
        (r) =>
          r.id !== release.id &&
          r.environmentId === release.environmentId &&
          r.platform === release.platform &&
          r.createdAt < release.createdAt
      )
      .sort((a, b) => b.createdAt - a.createdAt)[0];

    const confirmed = await confirmAction({
      title: 'Rollback Release?',
      description:
        'This immediately marks the selected release as rolled back and stops serving it to mobile devices.',
      details: priorSamePlatform
        ? `Will reactivate ${priorSamePlatform.bundleFileName} (${priorSamePlatform.targetAppVersion}, ${priorSamePlatform.platform})`
        : `No prior ${release.platform} release exists in ${release.environmentId}; devices will fall back to their embedded bundle.`,
      confirmLabel: 'Confirm Rollback',
      tone: 'danger',
    });
    if (!confirmed) return;

    try {
      const res = await rollbackRelease(appId, release.id, user.uid);
      showToast(res.message, 'success');
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to rollback release.', 'error');
    }
  };

  if (loading) {
    return (
      <div className="py-12 text-center text-zinc-400 text-xs">
        Loading application details...
      </div>
    );
  }

  if (!app) {
    return (
      <div className="py-12 text-center">
        <p className="text-zinc-800 font-semibold text-sm">Application not found.</p>
        <Link
          to="/dashboard/apps"
          className="text-emerald-700 text-xs mt-2 inline-block hover:underline"
        >
          ← Back to Apps
        </Link>
      </div>
    );
  }

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-200/80 pb-5">
        <div>
          <Link
            to="/dashboard/apps"
            className="text-xs text-zinc-500 hover:text-zinc-900 inline-flex items-center gap-1 mb-2 font-medium"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Applications
          </Link>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h2 className="text-xl sm:text-2xl font-bold text-zinc-950 tracking-tight">
              {app.name}
            </h2>
            <div className="flex items-center gap-1">
              {app.platforms.map((p) => (
                <span
                  key={p}
                  className="px-1.5 py-0.5 rounded text-[10px] font-mono uppercase bg-zinc-100 text-zinc-600 border border-zinc-200/80"
                >
                  {p}
                </span>
              ))}
            </div>
          </div>
          <p className="text-xs font-mono lowercase text-emerald-700 mt-1">
            {app.basePackageName.toLowerCase()}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsNewReleaseOpen(true)}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white font-medium text-xs transition-colors"
        >
          <UploadCloud className="w-3.5 h-3.5" />
          Push Update
        </button>
      </div>

      <div className="bg-white border border-zinc-200/90 rounded-2xl p-4 sm:p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-sm font-semibold text-zinc-950">Environments &amp; Keys</h3>
            <p className="text-xs text-zinc-500 mt-0.5">
              Deployment keys and bundle IDs per build flavor.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAddEnv((v) => !v)}
            className="text-xs font-medium text-zinc-900 hover:text-emerald-700 inline-flex items-center gap-1 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" /> Add Channel
          </button>
        </div>

        <AnimatePresence initial={false}>
          {showAddEnv && (
            <motion.form
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.18, ease: EASE_EXPO }}
              onSubmit={(e) => void handleAddEnv(e)}
              className="mb-4 p-3.5 rounded-xl bg-[#FAFAFA] border border-zinc-200 flex flex-col sm:flex-row sm:items-end gap-3 overflow-hidden"
            >
              <div className="flex-1">
                <label className="block text-[10px] uppercase font-semibold text-zinc-500 mb-1">
                  Environment Name
                </label>
                <input
                  type="text"
                  required
                  value={newEnvName}
                  onChange={(e) => setNewEnvName(e.target.value)}
                  placeholder="e.g. Beta"
                  className="w-full bg-white border border-zinc-200 rounded-lg px-3 py-1.5 text-xs text-zinc-950 focus:outline-none focus:border-zinc-900"
                />
              </div>

              <div className="flex-1">
                <label className="block text-[10px] uppercase font-semibold text-zinc-500 mb-1">
                  Package Suffix
                </label>
                <input
                  type="text"
                  value={newEnvSuffix}
                  onChange={(e) => setNewEnvSuffix(e.target.value.toLowerCase())}
                  placeholder="e.g. .beta"
                  className="w-full bg-white border border-zinc-200 rounded-lg px-3 py-1.5 text-xs font-mono lowercase text-emerald-700 focus:outline-none focus:border-zinc-900"
                />
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  className="px-3.5 py-1.5 rounded-lg bg-zinc-950 hover:bg-zinc-800 text-white font-medium text-xs"
                >
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddEnv(false)}
                  className="px-3 py-1.5 text-xs text-zinc-500 hover:text-zinc-900"
                >
                  Cancel
                </button>
              </div>
            </motion.form>
          )}
        </AnimatePresence>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {app.environments.map((env) => (
            <div
              key={env.id}
              className="p-4 rounded-xl bg-[#FAFAFA] border border-zinc-200/80 space-y-2.5"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-zinc-950 capitalize">{env.name}</span>
                <span className="text-[10px] font-mono lowercase text-zinc-500">
                  {env.suffix.toLowerCase() || 'root'}
                </span>
              </div>

              <p className="text-xs font-mono lowercase text-zinc-700 break-all">
                {env.computedPackageName.toLowerCase()}
              </p>

              <div className="pt-2 border-t border-zinc-200/70 space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-zinc-400">Deployment Key</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleRotateKey(env.id, env.name)}
                      className="inline-flex items-center gap-1 text-zinc-500 hover:text-amber-700 font-medium"
                    >
                      <RefreshCw className="w-3 h-3" /> Rotate
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleCopy(env.deploymentKey)}
                      className="inline-flex items-center gap-1 font-mono text-zinc-900 hover:text-emerald-700 font-medium"
                    >
                      {copiedKey === env.deploymentKey ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-600" /> Copied
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" /> Copy
                        </>
                      )}
                    </button>
                  </div>
                </div>
                <div className="font-mono text-[11px] text-zinc-600 bg-white p-2 rounded-lg border border-zinc-200 truncate">
                  {env.deploymentKey}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-white border border-zinc-200/90 rounded-2xl p-4 sm:p-6">
        <div className="mb-4">
          <h3 className="text-sm font-semibold text-zinc-950">Deployment History</h3>
          <p className="text-xs text-zinc-500 mt-0.5">
            All over-the-air updates published to {app.name}.
          </p>
        </div>

        {releases.length === 0 ? (
          <div className="py-10 text-center text-zinc-400 text-xs border border-dashed border-zinc-200 rounded-xl">
            No releases published to this app yet.
          </div>
        ) : (
          <>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-zinc-100 text-zinc-400 font-medium">
                    <th className="py-2.5 px-3">File / SHA</th>
                    <th className="py-2.5 px-3">Channel</th>
                    <th className="py-2.5 px-3">Target</th>
                    <th className="py-2.5 px-3">OS</th>
                    <th className="py-2.5 px-3">Rollout</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3">Size</th>
                    <th className="py-2.5 px-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {releases.map((rel) => (
                    <tr key={rel.id} className="hover:bg-zinc-50/70 transition-colors">
                      <td className="py-3 px-3">
                        <div className="font-medium text-zinc-950">{rel.bundleFileName}</div>
                        <div className="text-[10px] text-zinc-400 font-mono">
                          {rel.bundleHash.substring(0, 16)}...
                        </div>
                      </td>
                      <td className="py-3 px-3 capitalize font-mono text-zinc-700">
                        {rel.environmentId}
                      </td>
                      <td className="py-3 px-3 font-mono font-medium text-emerald-700">
                        {rel.targetAppVersion}
                      </td>
                      <td className="py-3 px-3 font-mono uppercase text-zinc-600">
                        {rel.platform}
                      </td>
                      <td className="py-3 px-3 font-mono tabular-nums">
                        {rel.rolloutPercentage}%
                      </td>
                      <td className="py-3 px-3">
                        {rel.status === 'active' && (
                          <span className="text-[11px] font-medium text-emerald-700">● Active</span>
                        )}
                        {rel.status === 'rolled_back' && (
                          <span className="text-[11px] font-medium text-rose-600">
                            ● Rolled Back
                          </span>
                        )}
                        {rel.status === 'disabled' && (
                          <span className="text-[11px] font-medium text-zinc-400">○ Paused</span>
                        )}
                      </td>
                      <td className="py-3 px-3 font-mono text-zinc-500 tabular-nums">
                        {formatBytes(rel.bundleSize)}
                      </td>
                      <td className="py-3 px-3 text-right">
                        {rel.status === 'active' ? (
                          <button
                            type="button"
                            onClick={() => void handleRollback(rel)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium text-rose-600 hover:bg-rose-50 border border-zinc-200 hover:border-rose-200 transition-colors"
                          >
                            <RotateCcw className="w-3 h-3" /> Rollback
                          </button>
                        ) : (
                          <span className="text-zinc-300">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="md:hidden space-y-2.5">
              {releases.map((rel) => (
                <div
                  key={rel.id}
                  className="p-3.5 rounded-xl border border-zinc-200/80 bg-[#FAFAFA] space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-zinc-950 truncate">
                        {rel.bundleFileName}
                      </p>
                      <p className="text-[10px] font-mono text-zinc-400">
                        {rel.bundleHash.substring(0, 14)}...
                      </p>
                    </div>
                    <span
                      className={`text-[10px] font-medium shrink-0 ${
                        rel.status === 'active'
                          ? 'text-emerald-700'
                          : rel.status === 'rolled_back'
                          ? 'text-rose-600'
                          : 'text-zinc-400'
                      }`}
                    >
                      ● {rel.status === 'active' ? 'Active' : rel.status === 'rolled_back' ? 'Rolled Back' : 'Paused'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] font-mono text-zinc-600">
                    <span>
                      {rel.environmentId} • {rel.platform.toUpperCase()} • {rel.targetAppVersion}
                    </span>
                    <span>{formatBytes(rel.bundleSize)}</span>
                  </div>
                  {rel.status === 'active' && (
                    <button
                      type="button"
                      onClick={() => void handleRollback(rel)}
                      className="w-full py-1.5 rounded-lg text-[11px] font-medium text-rose-600 bg-white border border-zinc-200 flex items-center justify-center gap-1"
                    >
                      <RotateCcw className="w-3 h-3" /> Rollback
                    </button>
                  )}
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      <NewReleaseModal
        isOpen={isNewReleaseOpen}
        onClose={() => setIsNewReleaseOpen(false)}
        apps={[app]}
        preSelectedAppId={app.id}
        onCreated={() => {
          setIsNewReleaseOpen(false);
          void loadData();
        }}
      />
    </PageTransition>
  );
};

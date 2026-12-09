import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useOutletContext, useSearchParams } from 'react-router-dom';
import { motion } from 'motion/react';
import type { ReleaseModel } from '@shared/types';
import {
  Check,
  Copy,
  Download,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Search,
  UploadCloud,
} from 'lucide-react';
import { fetchReleases, rollbackRelease, updateRelease } from '../services/releasesService';
import { formatBytes, formatDate, timeAgo } from '../utils/formatters';
import { useAuth } from '../context/AuthContext';
import { useConfirm } from '../components/ui/ConfirmDialogProvider';
import { useToast } from '../components/ui/ToastProvider';
import type { DashboardOutletContext } from '../components/layout/DashboardLayout';
import {
  PageTransition,
  SPRING_SNAPPY,
  StaggerItem,
  StaggerList,
} from '../components/motion/MotionPrimitives';
import { NewReleaseModal } from './NewReleaseModal';

const STATUS_TABS = [
  { id: 'all', label: 'All' },
  { id: 'active', label: 'Active' },
  { id: 'disabled', label: 'Paused' },
  { id: 'rolled_back', label: 'Rolled Back' },
] as const;

export const ReleasesListPage: React.FC = () => {
  const { apps } = useOutletContext<DashboardOutletContext>();
  const { user } = useAuth();
  const { confirmAction } = useConfirm();
  const { showToast } = useToast();
  const [searchParams] = useSearchParams();

  const [releases, setReleases] = useState<ReleaseModel[]>([]);
  const [loading, setLoading] = useState(true);
  const [isNewReleaseOpen, setIsNewReleaseOpen] = useState(searchParams.get('new') === 'true');
  const [copiedHash, setCopiedHash] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [filterAppId, setFilterAppId] = useState<string>('all');
  const [filterEnv, setFilterEnv] = useState<string>('all');
  const [filterPlatform, setFilterPlatform] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');

  const loadReleases = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const data = await fetchReleases(user.uid);
      setReleases(data);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load releases.', 'error');
    } finally {
      setLoading(false);
    }
  }, [user, showToast]);

  useEffect(() => {
    void loadReleases();
  }, [loadReleases]);

  const handleCopyHash = async (hash: string) => {
    try {
      await navigator.clipboard.writeText(hash);
      setCopiedHash(hash);
      setTimeout(() => setCopiedHash(null), 1800);
    } catch {
      showToast('Clipboard access denied.', 'error');
    }
  };

  const handleRollback = async (release: ReleaseModel) => {
    if (!user) return;
    const prior = releases
      .filter(
        (r) =>
          r.id !== release.id &&
          r.appId === release.appId &&
          r.environmentId === release.environmentId &&
          r.platform === release.platform &&
          r.createdAt < release.createdAt
      )
      .sort((a, b) => b.createdAt - a.createdAt)[0];

    const confirmed = await confirmAction({
      title: 'Rollback Release?',
      description:
        'Mobile devices will immediately stop receiving this bundle. Only releases targeting the same app, environment, and platform are eligible for reactivation.',
      details: prior
        ? `Reactivating: ${prior.bundleFileName} (${prior.targetAppVersion} • ${prior.platform})`
        : `No prior ${release.platform} release found in ${release.environmentId}.`,
      confirmLabel: 'Rollback Release',
      tone: 'danger',
    });
    if (!confirmed) return;

    try {
      const res = await rollbackRelease(release.appId, release.id, user.uid);
      showToast(res.message, 'success');
      await loadReleases();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to rollback release.', 'error');
    }
  };

  const handleTogglePause = async (release: ReleaseModel) => {
    if (!user) return;
    const nextStatus = release.status === 'active' ? 'disabled' : 'active';
    try {
      await updateRelease(release.appId, release.id, { status: nextStatus }, user.uid);
      setReleases((prev) =>
        prev.map((r) => (r.id === release.id ? { ...r, status: nextStatus } : r))
      );
      showToast(nextStatus === 'disabled' ? 'Release paused.' : 'Release resumed.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update release status.', 'error');
    }
  };

  const handleRolloutChange = async (release: ReleaseModel, newPercentage: number) => {
    if (!user) return;
    const previousPercentage = release.rolloutPercentage;
    setReleases((prev) =>
      prev.map((r) => (r.id === release.id ? { ...r, rolloutPercentage: newPercentage } : r))
    );
    try {
      await updateRelease(
        release.appId,
        release.id,
        { rolloutPercentage: newPercentage },
        user.uid
      );
      showToast(`Rollout updated to ${newPercentage}%.`, 'success');
    } catch (err) {
      setReleases((prev) =>
        prev.map((r) =>
          r.id === release.id ? { ...r, rolloutPercentage: previousPercentage } : r
        )
      );
      showToast(
        err instanceof Error ? err.message : 'Failed to update rollout percentage.',
        'error'
      );
    }
  };

  const availableEnvironments = useMemo(
    () =>
      Array.from(
        new Set([
          'development',
          'staging',
          'production',
          ...releases.map((r) => r.environmentId),
          ...apps.flatMap((a) => a.environments.map((e) => e.id)),
        ])
      ),
    [releases, apps]
  );

  const filteredReleases = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return releases.filter((r) => {
      if (filterAppId !== 'all' && r.appId !== filterAppId) return false;
      if (filterEnv !== 'all' && r.environmentId !== filterEnv) return false;
      if (filterPlatform !== 'all' && r.platform !== filterPlatform) return false;
      if (filterStatus !== 'all' && r.status !== filterStatus) return false;
      if (
        q &&
        !r.bundleFileName.toLowerCase().includes(q) &&
        !r.targetAppVersion.toLowerCase().includes(q) &&
        !r.releaseNotes.toLowerCase().includes(q) &&
        !r.bundleHash.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [releases, filterAppId, filterEnv, filterPlatform, filterStatus, searchQuery]);

  return (
    <PageTransition className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-zinc-950 tracking-tight">
            Releases &amp; OTA Deployments
          </h2>
          <p className="text-xs text-zinc-500 mt-0.5">
            Inspect hashes, adjust staged rollouts, pause, or roll back releases.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsNewReleaseOpen(true)}
          disabled={apps.length === 0}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white font-medium text-xs transition-colors disabled:opacity-40"
        >
          <Plus className="w-3.5 h-3.5" />
          Push New Release
        </button>
      </div>

      {/* Responsive Filter Bar */}
      <div className="p-3.5 rounded-2xl bg-white border border-zinc-200/90 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {/* Animated Status Segmented Pill */}
          <div className="inline-flex p-1 rounded-xl bg-zinc-100 overflow-x-auto max-w-full">
            {STATUS_TABS.map((tab) => {
              const active = filterStatus === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterStatus(tab.id)}
                  className={`relative px-3 py-1 rounded-lg text-xs font-medium whitespace-nowrap transition-colors z-10 ${
                    active ? 'text-zinc-950' : 'text-zinc-500 hover:text-zinc-800'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="releases-status-pill"
                      transition={SPRING_SNAPPY}
                      className="absolute inset-0 rounded-lg bg-white shadow-sm -z-10"
                    />
                  )}
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="relative w-full sm:w-56">
            <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search version, hash, notes..."
              className="w-full bg-zinc-50 focus:bg-white border border-zinc-200 rounded-xl pl-8 pr-3 py-1.5 text-xs text-zinc-950 focus:outline-none focus:border-zinc-900"
            />
          </div>
        </div>

        <div className="grid grid-cols-3 sm:flex sm:items-center gap-2 text-xs">
          <select
            value={filterAppId}
            onChange={(e) => setFilterAppId(e.target.value)}
            aria-label="Filter by application"
            className="bg-zinc-50 border border-zinc-200 rounded-lg px-2.5 py-1.5 text-xs text-zinc-800 focus:outline-none focus:border-zinc-900 truncate"
          >
            <option value="all">All Apps</option>
            {apps.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>

          <select
            value={filterEnv}
            onChange={(e) => setFilterEnv(e.target.value)}
            aria-label="Filter by environment"
            className="bg-zinc-50 border border-zinc-200 rounded-lg px-2.5 py-1.5 text-xs text-zinc-800 focus:outline-none focus:border-zinc-900 capitalize truncate"
          >
            <option value="all">All Channels</option>
            {availableEnvironments.map((env) => (
              <option key={env} value={env} className="capitalize">
                {env}
              </option>
            ))}
          </select>

          <select
            value={filterPlatform}
            onChange={(e) => setFilterPlatform(e.target.value)}
            aria-label="Filter by platform"
            className="bg-zinc-50 border border-zinc-200 rounded-lg px-2.5 py-1.5 text-xs text-zinc-800 focus:outline-none focus:border-zinc-900 truncate"
          >
            <option value="all">All OS</option>
            <option value="universal">Universal</option>
            <option value="android">Android</option>
            <option value="ios">iOS</option>
          </select>

          <span className="hidden sm:inline text-zinc-400 ml-auto font-mono text-[11px] tabular-nums">
            {filteredReleases.length} releases
          </span>
        </div>
      </div>

      <div className="space-y-3">
        {loading ? (
          <div className="text-center py-12 bg-white border border-zinc-200/90 rounded-2xl text-xs text-zinc-400">
            Loading releases...
          </div>
        ) : filteredReleases.length === 0 ? (
          <div className="text-center py-14 bg-white border border-dashed border-zinc-200 rounded-2xl">
            <UploadCloud className="w-8 h-8 text-zinc-400 mx-auto mb-2.5" />
            <p className="text-sm font-semibold text-zinc-900">No releases match your filter</p>
            <p className="text-xs text-zinc-500 mt-1">
              Reset filters or deploy a new OTA release.
            </p>
          </div>
        ) : (
          <StaggerList className="space-y-3">
            {filteredReleases.map((rel) => {
              const parentApp = apps.find((a) => a.id === rel.appId);
              return (
                <StaggerItem
                  key={rel.id}
                  className="bg-white border border-zinc-200/90 rounded-2xl p-4 sm:p-5 hover:border-zinc-300 transition-colors space-y-3.5"
                >
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-zinc-950 text-sm truncate">
                          {rel.bundleFileName}
                        </span>
                        <span className="capitalize px-2 py-0.5 rounded text-[10px] font-mono bg-zinc-100 text-zinc-700 border border-zinc-200/80">
                          {rel.environmentId}
                        </span>
                        <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-zinc-100 text-zinc-600 border border-zinc-200/80">
                          {rel.platform}
                        </span>
                        {rel.isMandatory && (
                          <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
                            Mandatory
                          </span>
                        )}
                        <span
                          className={`text-[11px] font-medium ${
                            rel.status === 'active'
                              ? 'text-emerald-700'
                              : rel.status === 'rolled_back'
                              ? 'text-rose-600'
                              : 'text-zinc-400'
                          }`}
                        >
                          ●{' '}
                          {rel.status === 'active'
                            ? 'Active'
                            : rel.status === 'rolled_back'
                            ? 'Rolled Back'
                            : 'Paused'}
                        </span>
                      </div>

                      <p className="text-[11px] text-zinc-500 mt-1">
                        {parentApp?.name || rel.appId} • {formatDate(rel.createdAt)} (
                        {timeAgo(rel.createdAt)})
                      </p>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                      {rel.bundleUrl && (
                        <a
                          href={rel.bundleUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-zinc-50 hover:bg-zinc-100 text-zinc-700 border border-zinc-200 transition-colors"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Download
                        </a>
                      )}
                      {rel.status !== 'rolled_back' && (
                        <button
                          type="button"
                          onClick={() => void handleTogglePause(rel)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-zinc-50 hover:bg-zinc-100 text-zinc-700 border border-zinc-200 transition-colors"
                        >
                          {rel.status === 'active' ? (
                            <>
                              <Pause className="w-3.5 h-3.5" /> Pause
                            </>
                          ) : (
                            <>
                              <Play className="w-3.5 h-3.5 text-emerald-600" /> Resume
                            </>
                          )}
                        </button>
                      )}
                      {rel.status === 'active' && (
                        <button
                          type="button"
                          onClick={() => void handleRollback(rel)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-rose-600 hover:bg-rose-50 border border-zinc-200 hover:border-rose-200 transition-colors"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          Rollback
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3 rounded-xl bg-[#FAFAFA] border border-zinc-200/80 text-xs">
                    <div>
                      <span className="text-[10px] text-zinc-400 block">Target Binary</span>
                      <span className="font-mono text-emerald-700 font-semibold">
                        {rel.targetAppVersion}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-zinc-400 block">Bundle Size</span>
                      <span className="font-mono text-zinc-800 tabular-nums">
                        {formatBytes(rel.bundleSize)}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-zinc-400 block">DL / Applied / RB</span>
                      <span className="font-mono text-zinc-900 font-medium tabular-nums">
                        {(rel.stats?.downloads ?? rel.downloadCount ?? 0).toLocaleString()} /{' '}
                        {(rel.stats?.applied ?? 0).toLocaleString()} /{' '}
                        <span className={(rel.stats?.rollbacks ?? 0) > 0 ? 'text-rose-600' : ''}>
                          {(rel.stats?.rollbacks ?? 0).toLocaleString()}
                        </span>
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-zinc-400 block">SHA-256</span>
                      <div className="flex items-center gap-1">
                        <span
                          className="font-mono text-zinc-600 text-[11px] truncate"
                          title={rel.bundleHash}
                        >
                          {rel.bundleHash.substring(0, 12)}...
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleCopyHash(rel.bundleHash)}
                          className="p-0.5 rounded text-zinc-400 hover:text-zinc-900"
                          title="Copy full SHA-256 hash"
                        >
                          {copiedHash === rel.bundleHash ? (
                            <Check className="w-3 h-3 text-emerald-600" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>

                  {rel.status === 'active' && (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                      <div className="flex items-center gap-3 flex-1 max-w-md">
                        <span className="text-xs text-zinc-500 font-medium">Rollout:</span>
                        <input
                          type="range"
                          min="1"
                          max="100"
                          step="1"
                          value={rel.rolloutPercentage}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            setReleases((prev) =>
                              prev.map((r) =>
                                r.id === rel.id ? { ...r, rolloutPercentage: val } : r
                              )
                            );
                          }}
                          onMouseUp={(e) =>
                            void handleRolloutChange(
                              rel,
                              Number((e.target as HTMLInputElement).value)
                            )
                          }
                          onTouchEnd={(e) =>
                            void handleRolloutChange(
                              rel,
                              Number((e.target as HTMLInputElement).value)
                            )
                          }
                          className="accent-emerald-600 flex-1 cursor-pointer"
                        />
                        <span className="text-xs font-mono font-semibold text-zinc-900 min-w-10 text-right tabular-nums">
                          {rel.rolloutPercentage}%
                        </span>
                      </div>

                      {rel.releaseNotes && (
                        <p className="text-xs text-zinc-500 italic truncate max-w-sm">
                          "{rel.releaseNotes}"
                        </p>
                      )}
                    </div>
                  )}
                </StaggerItem>
              );
            })}
          </StaggerList>
        )}
      </div>

      <NewReleaseModal
        isOpen={isNewReleaseOpen}
        onClose={() => setIsNewReleaseOpen(false)}
        apps={apps}
        onCreated={() => {
          setIsNewReleaseOpen(false);
          void loadReleases();
        }}
      />
    </PageTransition>
  );
};

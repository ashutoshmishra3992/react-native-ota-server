import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useOutletContext, useSearchParams } from 'react-router-dom';
import type { ReleaseModel } from '@shared/types';
import {
  Check,
  Copy,
  Download,
  FileCode,
  Filter,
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
import { NewReleaseModal } from './NewReleaseModal';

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
      showToast(
        nextStatus === 'disabled' ? 'Release paused.' : 'Release resumed.',
        'success'
      );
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
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">
            Releases & OTA Deployments
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Monitor deployments, inspect bundle hashes, adjust rollout percentages, pause, or roll back safely.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsNewReleaseOpen(true)}
          disabled={apps.length === 0}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs tracking-wide transition-all shadow-sm shadow-emerald-600/20 disabled:opacity-50"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          Push New Release
        </button>
      </div>

      <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-sm flex flex-wrap items-center gap-3 text-xs">
        <div className="flex items-center gap-2 text-slate-500 font-semibold uppercase tracking-wider text-[10px]">
          <Filter className="w-3.5 h-3.5 text-emerald-600" /> Filter:
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search version, hash, notes..."
            className="bg-slate-50 border border-slate-200 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-emerald-500 w-48"
          />
        </div>

        <select
          value={filterAppId}
          onChange={(e) => setFilterAppId(e.target.value)}
          className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-emerald-500 cursor-pointer"
        >
          <option value="all">All Applications</option>
          {apps.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>

        <select
          value={filterEnv}
          onChange={(e) => setFilterEnv(e.target.value)}
          className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-emerald-500 capitalize cursor-pointer"
        >
          <option value="all">All Environments</option>
          {availableEnvironments.map((env) => (
            <option key={env} value={env} className="capitalize">
              {env}
            </option>
          ))}
        </select>

        <select
          value={filterPlatform}
          onChange={(e) => setFilterPlatform(e.target.value)}
          className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-emerald-500 cursor-pointer"
        >
          <option value="all">All Platforms</option>
          <option value="universal">Universal</option>
          <option value="android">Android</option>
          <option value="ios">iOS</option>
        </select>

        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-emerald-500 cursor-pointer"
        >
          <option value="all">All Statuses</option>
          <option value="active">Active</option>
          <option value="disabled">Disabled</option>
          <option value="rolled_back">Rolled Back</option>
        </select>

        <span className="text-slate-400 ml-auto font-mono text-[11px]">
          Showing {filteredReleases.length} releases
        </span>
      </div>

      <div className="space-y-4">
        {loading ? (
          <div className="text-center py-14 bg-white border border-slate-200 rounded-2xl text-xs text-slate-500">
            Loading releases...
          </div>
        ) : filteredReleases.length === 0 ? (
          <div className="text-center py-16 bg-white border border-dashed border-slate-200 rounded-2xl shadow-sm">
            <UploadCloud className="w-10 h-10 text-slate-400 mx-auto mb-3" />
            <p className="text-sm font-semibold text-slate-800">No releases match your filter</p>
            <p className="text-xs text-slate-500 mt-1">
              Try resetting filters or deploy a new release.
            </p>
          </div>
        ) : (
          filteredReleases.map((rel) => {
            const parentApp = apps.find((a) => a.id === rel.appId);
            return (
              <div
                key={rel.id}
                className="bg-white border border-slate-200 rounded-2xl p-5 hover:border-slate-300 transition-all shadow-sm space-y-4"
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-slate-100 border border-slate-200 text-emerald-700 flex items-center justify-center shrink-0">
                      <FileCode className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <span className="font-bold text-slate-900 text-base">
                          {rel.bundleFileName}
                        </span>
                        <span className="capitalize px-2.5 py-0.5 rounded text-[11px] font-mono bg-slate-100 border border-slate-200 text-slate-700">
                          {rel.environmentId}
                        </span>
                        <span className="text-[11px] font-mono uppercase px-2 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200">
                          {rel.platform}
                        </span>
                        {rel.isMandatory && (
                          <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200">
                            Mandatory
                          </span>
                        )}
                        {rel.status === 'active' && (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                            Active
                          </span>
                        )}
                        {rel.status === 'disabled' && (
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                            Paused
                          </span>
                        )}
                        {rel.status === 'rolled_back' && (
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                            Rolled Back
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-slate-500 mt-1">
                        Application:{' '}
                        <span className="text-slate-900 font-semibold">
                          {parentApp?.name || rel.appId}
                        </span>{' '}
                        • Deployed {formatDate(rel.createdAt)} ({timeAgo(rel.createdAt)})
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    {rel.bundleUrl && (
                      <a
                        href={rel.bundleUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 transition-all border border-slate-200"
                        title="Download bundle"
                      >
                        <Download className="w-3.5 h-3.5 text-emerald-600" />
                        Download Bundle
                      </a>
                    )}
                    {rel.status !== 'rolled_back' && (
                      <button
                        type="button"
                        onClick={() => void handleTogglePause(rel)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 transition-all"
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
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 transition-all cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Rollback Release
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">
                      Target Native Binary:
                    </span>
                    <span className="font-mono text-emerald-800 font-bold text-xs">
                      {rel.targetAppVersion}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">
                      Bundle Size:
                    </span>
                    <span className="font-mono text-slate-700">{formatBytes(rel.bundleSize)}</span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">
                      Telemetry (DL / Applied / RB):
                    </span>
                    <span className="font-mono text-slate-900 font-bold">
                      {(rel.stats?.downloads ?? rel.downloadCount ?? 0).toLocaleString()} /{' '}
                      {(rel.stats?.applied ?? 0).toLocaleString()} /{' '}
                      <span className={(rel.stats?.rollbacks ?? 0) > 0 ? 'text-rose-600' : ''}>
                        {(rel.stats?.rollbacks ?? 0).toLocaleString()}
                      </span>
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">
                      SHA-256 Hash:
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span
                        className="font-mono text-slate-600 text-[10px] truncate block"
                        title={rel.bundleHash}
                      >
                        {rel.bundleHash.substring(0, 14)}...
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleCopyHash(rel.bundleHash)}
                        className="p-1 rounded text-slate-400 hover:text-emerald-700 transition-colors"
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
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1">
                    <div className="flex items-center gap-3 flex-1 max-w-md">
                      <span className="text-xs text-slate-600 font-medium">Staged Rollout:</span>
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
                          void handleRolloutChange(rel, Number((e.target as HTMLInputElement).value))
                        }
                        onTouchEnd={(e) =>
                          void handleRolloutChange(rel, Number((e.target as HTMLInputElement).value))
                        }
                        className="accent-emerald-600 flex-1 cursor-pointer"
                      />
                      <span className="text-xs font-mono font-bold text-emerald-800 min-w-10 text-right">
                        {rel.rolloutPercentage}%
                      </span>
                    </div>

                    {rel.releaseNotes && (
                      <p className="text-xs text-slate-500 italic truncate max-w-sm">
                        "{rel.releaseNotes}"
                      </p>
                    )}
                  </div>
                )}
              </div>
            );
          })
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
    </div>
  );
};

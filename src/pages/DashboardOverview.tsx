import React, { useCallback, useEffect, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import type { ReleaseModel } from '@shared/types';
import { ArrowRight, Plus, RotateCcw, UploadCloud } from 'lucide-react';
import { fetchReleases, rollbackRelease } from '../services/releasesService';
import { formatBytes, timeAgo } from '../utils/formatters';
import { useAuth } from '../context/AuthContext';
import { useConfirm } from '../components/ui/ConfirmDialogProvider';
import { useToast } from '../components/ui/ToastProvider';
import type { DashboardOutletContext } from '../components/layout/DashboardLayout';
import { PageTransition, StaggerItem, StaggerList } from '../components/motion/MotionPrimitives';
import { CreateAppModal } from './CreateAppModal';
import { NewReleaseModal } from './NewReleaseModal';

export const DashboardOverview: React.FC = () => {
  const { apps, refreshApps } = useOutletContext<DashboardOutletContext>();
  const { user } = useAuth();
  const { confirmAction } = useConfirm();
  const { showToast } = useToast();

  const [releases, setReleases] = useState<ReleaseModel[]>([]);
  const [loading, setLoading] = useState(true);
  const [isCreateAppOpen, setIsCreateAppOpen] = useState(false);
  const [isNewReleaseOpen, setIsNewReleaseOpen] = useState(false);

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

  const totalDownloads = releases.reduce((sum, r) => sum + (r.downloadCount || 0), 0);
  const activeReleases = releases.filter((r) => r.status === 'active');
  const totalEndpoints = apps.reduce((acc, a) => acc + (a.environments?.length || 0), 0);

  const handleRollback = async (release: ReleaseModel) => {
    if (!user) return;
    const confirmed = await confirmAction({
      title: 'Rollback Release?',
      description:
        'Devices checking for updates will stop receiving this bundle and revert to the previous active release for the same platform.',
      details: `${release.bundleFileName} • ${release.environmentId} • ${release.platform}`,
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

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-zinc-950 tracking-tight">Overview</h2>
          <p className="text-xs text-zinc-500 mt-0.5">
            Status of your React Native apps and OTA deployments.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsCreateAppOpen(true)}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-zinc-50 border border-zinc-200 text-zinc-800 font-medium text-xs transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Application
          </button>
          <button
            type="button"
            onClick={() => setIsNewReleaseOpen(true)}
            disabled={apps.length === 0}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white font-medium text-xs transition-colors disabled:opacity-40"
          >
            <UploadCloud className="w-3.5 h-3.5" />
            Push Update
          </button>
        </div>
      </div>

      {/* Minimalist KPI Grid */}
      <StaggerList className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {[
          { label: 'Registered Apps', value: apps.length, sub: 'configured' },
          { label: 'Live Releases', value: activeReleases.length, sub: 'active' },
          { label: 'Updates Delivered', value: totalDownloads.toLocaleString(), sub: 'downloads' },
          { label: 'Deployment Keys', value: totalEndpoints, sub: 'channels' },
        ].map((metric) => (
          <StaggerItem
            key={metric.label}
            className="p-4 sm:p-5 rounded-2xl bg-white border border-zinc-200/90"
          >
            <span className="text-[11px] font-medium text-zinc-500 block">{metric.label}</span>
            <div className="mt-2.5 flex items-baseline justify-between gap-2">
              <span className="text-2xl font-bold text-zinc-950 font-mono tabular-nums">
                {metric.value}
              </span>
              <span className="text-[11px] text-zinc-400">{metric.sub}</span>
            </div>
          </StaggerItem>
        ))}
      </StaggerList>

      {/* Quick Navigation Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {[
          {
            to: '/dashboard/apps',
            title: 'Manage Applications',
            desc: 'Package suffixes, environments & deployment keys.',
          },
          {
            to: '/dashboard/api-keys',
            title: 'REST API & CI/CD Keys',
            desc: 'SHA-256 automation tokens & signed upload URLs.',
          },
          {
            to: '/dashboard/sdk-guide',
            title: 'Client SDK Integration',
            desc: 'RN 0.76+ ReactHost & AppDelegate loaders.',
          },
        ].map((tile) => (
          <Link
            key={tile.to}
            to={tile.to}
            className="p-4 rounded-2xl bg-white border border-zinc-200/90 hover:border-zinc-400 transition-colors group flex items-center justify-between gap-3"
          >
            <div className="min-w-0">
              <h3 className="text-xs font-semibold text-zinc-950">{tile.title}</h3>
              <p className="text-[11px] text-zinc-500 mt-0.5 truncate">{tile.desc}</p>
            </div>
            <ArrowRight className="w-3.5 h-3.5 text-zinc-400 group-hover:text-zinc-950 group-hover:translate-x-0.5 transition-all shrink-0" />
          </Link>
        ))}
      </div>

      {/* Recent Deployments */}
      <div className="bg-white border border-zinc-200/90 rounded-2xl p-4 sm:p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-sm font-semibold text-zinc-950 tracking-tight">
              Recent Deployments
            </h3>
            <p className="text-xs text-zinc-500 mt-0.5">Latest updates pushed across channels</p>
          </div>
          <Link
            to="/dashboard/releases"
            className="text-xs font-medium text-zinc-700 hover:text-zinc-950 flex items-center gap-1"
          >
            View all <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {loading ? (
          <div className="py-10 text-center text-xs text-zinc-400">Loading recent releases...</div>
        ) : releases.length === 0 ? (
          <div className="text-center py-10 border border-dashed border-zinc-200 rounded-xl">
            <UploadCloud className="w-7 h-7 text-zinc-400 mx-auto mb-2.5" />
            <p className="text-xs font-semibold text-zinc-900">No releases deployed yet</p>
            <p className="text-[11px] text-zinc-500 mt-1 max-w-xs mx-auto">
              {apps.length === 0
                ? 'Register your first React Native application, then push an OTA bundle.'
                : 'Push your first bundle update to distribute instantly.'}
            </p>
            <button
              type="button"
              onClick={() =>
                apps.length === 0 ? setIsCreateAppOpen(true) : setIsNewReleaseOpen(true)
              }
              className="mt-4 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white font-medium text-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              {apps.length === 0 ? 'Create First App' : 'Push First Release'}
            </button>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-zinc-100 text-zinc-400 font-medium">
                    <th className="py-2.5 px-3">Release / App</th>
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
                  {releases.slice(0, 5).map((rel) => {
                    const parentApp = apps.find((a) => a.id === rel.appId);
                    return (
                      <tr key={rel.id} className="hover:bg-zinc-50/70 transition-colors">
                        <td className="py-3 px-3">
                          <div className="font-medium text-zinc-950">{rel.bundleFileName}</div>
                          <div className="text-[11px] text-zinc-400">
                            {parentApp?.name || rel.appId} • {timeAgo(rel.createdAt)}
                          </div>
                        </td>
                        <td className="py-3 px-3 font-mono text-zinc-700 capitalize">
                          {rel.environmentId}
                        </td>
                        <td className="py-3 px-3 font-mono text-emerald-700 font-medium">
                          {rel.targetAppVersion}
                        </td>
                        <td className="py-3 px-3 font-mono uppercase text-zinc-600">
                          {rel.platform}
                        </td>
                        <td className="py-3 px-3 font-mono tabular-nums text-zinc-700">
                          {rel.rolloutPercentage}%
                        </td>
                        <td className="py-3 px-3">
                          {rel.status === 'active' && (
                            <span className="text-[11px] font-medium text-emerald-700">
                              ● Active
                            </span>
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
                              <RotateCcw className="w-3 h-3" />
                              Rollback
                            </button>
                          ) : (
                            <span className="text-zinc-300">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Card List */}
            <div className="md:hidden space-y-2.5">
              {releases.slice(0, 5).map((rel) => {
                const parentApp = apps.find((a) => a.id === rel.appId);
                return (
                  <div
                    key={rel.id}
                    className="p-3.5 rounded-xl border border-zinc-200/80 bg-[#FAFAFA] space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-zinc-950 truncate">
                          {rel.bundleFileName}
                        </p>
                        <p className="text-[11px] text-zinc-500">
                          {parentApp?.name || rel.appId} • {timeAgo(rel.createdAt)}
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
                    <div className="flex items-center justify-between text-[11px] font-mono text-zinc-600 pt-1 border-t border-zinc-200/60">
                      <span>
                        {rel.environmentId} • {rel.platform.toUpperCase()} • {rel.targetAppVersion}
                      </span>
                      <span>{rel.rolloutPercentage}%</span>
                    </div>
                    {rel.status === 'active' && (
                      <button
                        type="button"
                        onClick={() => void handleRollback(rel)}
                        className="w-full py-1.5 rounded-lg text-[11px] font-medium text-rose-600 bg-white border border-zinc-200 hover:border-rose-200 flex items-center justify-center gap-1"
                      >
                        <RotateCcw className="w-3 h-3" /> Rollback Release
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      <CreateAppModal
        isOpen={isCreateAppOpen}
        onClose={() => setIsCreateAppOpen(false)}
        onCreated={() => {
          setIsCreateAppOpen(false);
          void refreshApps();
        }}
      />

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

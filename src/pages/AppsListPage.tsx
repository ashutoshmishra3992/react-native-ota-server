import React, { useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import {
  Check,
  ChevronRight,
  Copy,
  Layers,
  Plus,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import type { DashboardOutletContext } from '../components/layout/DashboardLayout';
import { deleteApp } from '../services/appsService';
import { useAuth } from '../context/AuthContext';
import { useConfirm } from '../components/ui/ConfirmDialogProvider';
import { useToast } from '../components/ui/ToastProvider';
import { PageTransition, StaggerItem, StaggerList } from '../components/motion/MotionPrimitives';
import { CreateAppModal } from './CreateAppModal';
import { NewReleaseModal } from './NewReleaseModal';

export const AppsListPage: React.FC = () => {
  const { apps, refreshApps } = useOutletContext<DashboardOutletContext>();
  const { user } = useAuth();
  const { confirmAction } = useConfirm();
  const { showToast } = useToast();

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [selectedAppForRelease, setSelectedAppForRelease] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleCopy = async (key: string) => {
    try {
      await navigator.clipboard.writeText(key);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      showToast('Clipboard access denied.', 'error');
    }
  };

  const handleDelete = async (appId: string, name: string) => {
    if (!user) return;
    const confirmed = await confirmAction({
      title: `Delete "${name}"?`,
      description:
        'This permanently deletes the application and invalidates all of its environment deployment keys.',
      confirmLabel: 'Delete Application',
      tone: 'danger',
    });

    if (!confirmed) return;

    try {
      await deleteApp(appId, user.uid);
      showToast(`Deleted "${name}".`, 'success');
      await refreshApps();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to delete app.', 'error');
    }
  };

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-zinc-950 tracking-tight">
            Applications
          </h2>
          <p className="text-xs text-zinc-500 mt-0.5">
            Manage apps, package name suffixes, environments, and deployment keys.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsCreateOpen(true)}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white font-medium text-xs transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          Register New App
        </button>
      </div>

      {apps.length === 0 ? (
        <div className="text-center py-14 bg-white border border-dashed border-zinc-200 rounded-2xl p-6">
          <Layers className="w-9 h-9 text-zinc-400 mx-auto mb-3" />
          <h3 className="text-sm font-semibold text-zinc-950">No applications configured yet</h3>
          <p className="text-xs text-zinc-500 mt-1 max-w-md mx-auto">
            Register your first app to generate isolated Development, Staging, and Production deployment keys.
          </p>
          <button
            type="button"
            onClick={() => setIsCreateOpen(true)}
            className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white font-medium text-xs"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Application Now
          </button>
        </div>
      ) : (
        <StaggerList className="grid grid-cols-1 gap-4">
          {apps.map((app) => (
            <StaggerItem
              key={app.id}
              className="bg-white border border-zinc-200/90 rounded-2xl p-4 sm:p-6 hover:border-zinc-300 transition-colors"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-zinc-100 pb-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <Link
                      to={`/dashboard/apps/${app.id}`}
                      className="text-base font-semibold text-zinc-950 hover:text-emerald-700 transition-colors truncate"
                    >
                      {app.name}
                    </Link>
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
                  <p className="text-xs font-mono text-emerald-700 mt-0.5 lowercase truncate">
                    {app.basePackageName.toLowerCase()}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedAppForRelease(app.id)}
                    className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-medium transition-colors"
                  >
                    <UploadCloud className="w-3.5 h-3.5" />
                    Push Release
                  </button>
                  <Link
                    to={`/dashboard/apps/${app.id}`}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-zinc-100 hover:bg-zinc-200/80 text-zinc-700 text-xs font-medium transition-colors"
                  >
                    Details <ChevronRight className="w-3.5 h-3.5" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => void handleDelete(app.id, app.name)}
                    className="p-1.5 rounded-lg text-zinc-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                    title="Delete App"
                    aria-label={`Delete ${app.name}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {app.environments.map((env) => (
                  <div
                    key={env.id}
                    className="p-3.5 rounded-xl bg-[#FAFAFA] border border-zinc-200/80 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-zinc-900 capitalize">
                        {env.name}
                      </span>
                      <span className="text-[10px] font-mono text-zinc-500">
                        {env.suffix.toLowerCase() || 'root'}
                      </span>
                    </div>

                    <p className="text-[11px] font-mono lowercase text-zinc-700 truncate">
                      {env.computedPackageName.toLowerCase()}
                    </p>

                    <div className="pt-2 border-t border-zinc-200/70 flex items-center justify-between gap-2 text-[10px]">
                      <span className="font-mono text-zinc-500 truncate">{env.deploymentKey}</span>
                      <button
                        type="button"
                        onClick={() => void handleCopy(env.deploymentKey)}
                        className="p-1 rounded text-zinc-400 hover:text-zinc-900 hover:bg-white transition-colors shrink-0"
                        title="Copy Deployment Key"
                        aria-label={`Copy ${env.name} deployment key`}
                      >
                        {copiedKey === env.deploymentKey ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </StaggerItem>
          ))}
        </StaggerList>
      )}

      <CreateAppModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onCreated={() => {
          setIsCreateOpen(false);
          void refreshApps();
        }}
      />

      <NewReleaseModal
        isOpen={Boolean(selectedAppForRelease)}
        onClose={() => setSelectedAppForRelease(null)}
        apps={apps}
        preSelectedAppId={selectedAppForRelease || undefined}
        onCreated={() => {
          setSelectedAppForRelease(null);
          void refreshApps();
        }}
      />
    </PageTransition>
  );
};

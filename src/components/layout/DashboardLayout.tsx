import React, { useCallback, useEffect, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import type { AppModel } from '@shared/types';
import { ChevronDown, Menu, Plus, Search, Smartphone, Sparkles } from 'lucide-react';
import { Sidebar } from './Sidebar';
import { useAuth } from '../../context/AuthContext';
import { fetchApps } from '../../services/appsService';
import { CommandPalette } from '../ui/CommandPalette';
import { ErrorBoundary } from '../ui/ErrorBoundary';
import { useToast } from '../ui/ToastProvider';

export interface DashboardOutletContext {
  apps: AppModel[];
  loadingApps: boolean;
  selectedAppId: string;
  setSelectedAppId: (id: string) => void;
  refreshApps: () => Promise<void>;
}

export const DashboardLayout: React.FC = () => {
  const { user, isSandboxMode } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [apps, setApps] = useState<AppModel[]>([]);
  const [loadingApps, setLoadingApps] = useState(true);
  const [selectedAppId, setSelectedAppId] = useState<string>('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);

  const refreshApps = useCallback(async () => {
    if (!user) return;
    setLoadingApps(true);
    try {
      const list = await fetchApps(user.uid);
      setApps(list);
      setSelectedAppId((prev) => {
        if (prev && list.some((a) => a.id === prev)) return prev;
        return list[0]?.id || '';
      });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load applications.', 'error');
    } finally {
      setLoadingApps(false);
    }
  }, [user, showToast]);

  useEffect(() => {
    void refreshApps();
  }, [refreshApps]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const currentApp = apps.find((a) => a.id === selectedAppId);

  const handleAppChange = (newAppId: string) => {
    setSelectedAppId(newAppId);
    if (!newAppId) return;
    if (location.pathname.startsWith('/dashboard/apps/')) {
      navigate(`/dashboard/apps/${newAppId}`);
    }
  };

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      <div className="hidden md:flex">
        <Sidebar />
      </div>

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm transition-opacity"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-50 animate-slide-right">
            <Sidebar onClose={() => setMobileMenuOpen(false)} />
          </div>
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0 overflow-y-auto">
        {isSandboxMode && (
          <div className="bg-amber-50 border-b border-amber-200 px-4 py-1.5 text-center text-[11px] font-medium text-amber-900">
            Local Sandbox Mode — Firebase environment variables are not set; data persists in browser storage only.
          </div>
        )}

        <header className="h-16 border-b border-slate-200 bg-white/95 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between sticky top-0 z-30 shadow-sm">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="md:hidden p-2 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
              aria-label="Open sidebar menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2 text-sm">
              <span className="hidden sm:inline text-slate-500 text-xs uppercase tracking-wider font-semibold">
                Active App:
              </span>
              <div className="relative">
                <select
                  value={selectedAppId}
                  onChange={(e) => handleAppChange(e.target.value)}
                  className="bg-slate-50 border border-slate-200 hover:border-slate-300 rounded-xl px-2.5 sm:px-3 py-1.5 text-xs sm:text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 cursor-pointer pr-7 sm:pr-8 appearance-none transition-all shadow-sm max-w-[170px] sm:max-w-xs truncate"
                >
                  {apps.map((app) => (
                    <option key={app.id} value={app.id}>
                      {app.name} ({app.basePackageName.toLowerCase()})
                    </option>
                  ))}
                  {apps.length === 0 && <option value="">No apps found</option>}
                </select>
                <ChevronDown className="w-4 h-4 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            {currentApp && (
              <div className="hidden lg:flex items-center gap-2">
                <span className="text-xs px-2 py-0.5 rounded-lg bg-slate-100 border border-slate-200 text-slate-600 font-mono">
                  {currentApp.environments.length} Envs
                </span>
                <span className="text-xs px-2 py-0.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 font-mono flex items-center gap-1 font-medium">
                  <Smartphone className="w-3 h-3 text-emerald-600" />
                  {currentApp.platforms.join(', ')}
                </span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="hidden md:inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-medium bg-slate-100 hover:bg-slate-200/80 text-slate-600 border border-slate-200 transition-colors"
              title="Quick Search (Ctrl+K)"
            >
              <Search className="w-3.5 h-3.5" />
              <span>Quick Jump</span>
              <kbd className="text-[10px] font-mono bg-white px-1.5 py-0.5 rounded border border-slate-200 text-slate-500">
                ⌘K
              </kbd>
            </button>

            <Link
              to="/dashboard/simulator"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100/70 transition-all"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Live Tester
            </Link>

            <Link
              to="/dashboard/releases?new=true"
              className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs tracking-wide transition-all shadow-sm shadow-emerald-600/25"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span className="hidden xs:inline">Push Release</span>
              <span className="xs:hidden">Release</span>
            </Link>
          </div>
        </header>

        <main className="p-4 sm:p-6 md:p-8 flex-1 max-w-7xl w-full mx-auto">
          <ErrorBoundary>
            <Outlet
              context={
                {
                  apps,
                  loadingApps,
                  selectedAppId,
                  setSelectedAppId,
                  refreshApps,
                } satisfies DashboardOutletContext
              }
            />
          </ErrorBoundary>
        </main>
      </div>

      <CommandPalette
        apps={apps}
        isOpen={paletteOpen}
        onClose={() => setPaletteOpen(false)}
      />
    </div>
  );
};

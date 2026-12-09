import React, { useCallback, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import type { AppModel } from '@shared/types';
import {
  ChevronDown,
  KeyRound,
  Layers,
  LayoutDashboard,
  Menu,
  Plus,
  Radio,
  Search,
  UploadCloud,
} from 'lucide-react';
import { Sidebar } from './Sidebar';
import { useAuth } from '../../context/AuthContext';
import { fetchApps } from '../../services/appsService';
import { CommandPalette } from '../ui/CommandPalette';
import { ErrorBoundary } from '../ui/ErrorBoundary';
import { useToast } from '../ui/ToastProvider';
import { EASE_EXPO, SPRING_SNAPPY } from '../motion/MotionPrimitives';

export interface DashboardOutletContext {
  apps: AppModel[];
  loadingApps: boolean;
  selectedAppId: string;
  setSelectedAppId: (id: string) => void;
  refreshApps: () => Promise<void>;
}

const MOBILE_TABS = [
  { to: '/dashboard', label: 'Home', icon: LayoutDashboard, end: true },
  { to: '/dashboard/apps', label: 'Apps', icon: Layers, end: false },
  { to: '/dashboard/releases', label: 'Releases', icon: UploadCloud, end: false },
  { to: '/dashboard/simulator', label: 'Tester', icon: Radio, end: false },
  { to: '/dashboard/api-keys', label: 'Keys', icon: KeyRound, end: false },
];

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
    <div className="flex min-h-screen bg-[#FAFAFA] text-zinc-950">
      <div className="hidden md:flex">
        <Sidebar />
      </div>

      {/* Mobile Slide-Over Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 md:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="fixed inset-0 bg-zinc-950/30 backdrop-blur-[2px]"
              onClick={() => setMobileMenuOpen(false)}
            />
            <motion.div
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.24, ease: EASE_EXPO }}
              className="relative z-50"
            >
              <Sidebar onClose={() => setMobileMenuOpen(false)} />
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <div className="flex-1 flex flex-col min-w-0 overflow-x-hidden">
        {isSandboxMode && (
          <div className="bg-amber-50 border-b border-amber-200/80 px-4 py-1 text-center text-[11px] font-medium text-amber-900">
            Local Sandbox Mode — Data persists in browser storage only.
          </div>
        )}

        <header className="h-14 border-b border-zinc-200/80 bg-white/85 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between sticky top-0 z-30">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="md:hidden p-1.5 rounded-lg text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100 transition-colors"
              aria-label="Open sidebar menu"
            >
              <Menu className="w-4 h-4" />
            </button>

            <div className="relative min-w-0">
              <select
                value={selectedAppId}
                onChange={(e) => handleAppChange(e.target.value)}
                aria-label="Select active application"
                className="bg-zinc-50 hover:bg-zinc-100/80 border border-zinc-200/90 rounded-lg px-2.5 py-1.5 text-xs font-medium text-zinc-800 focus:outline-none focus:border-zinc-400 cursor-pointer pr-7 appearance-none transition-colors max-w-[165px] sm:max-w-[260px] truncate"
              >
                {apps.map((app) => (
                  <option key={app.id} value={app.id}>
                    {app.name} ({app.basePackageName.toLowerCase()})
                  </option>
                ))}
                {apps.length === 0 && <option value="">No apps yet</option>}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-zinc-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            {currentApp && (
              <span className="hidden lg:inline-flex items-center gap-1.5 text-[11px] text-zinc-500 font-mono">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                {currentApp.environments.length} envs • {currentApp.platforms.join(' / ')}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-zinc-50 hover:bg-zinc-100 text-zinc-500 border border-zinc-200/80 transition-colors"
              title="Quick Search (Ctrl+K)"
            >
              <Search className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Search</span>
              <kbd className="hidden md:inline text-[10px] font-mono bg-white px-1 py-0.2 rounded border border-zinc-200 text-zinc-400">
                ⌘K
              </kbd>
            </button>

            <Link
              to="/dashboard/releases?new=true"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-950 hover:bg-zinc-800 text-white font-medium text-xs transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="hidden xs:inline">Push Release</span>
              <span className="xs:hidden">Push</span>
            </Link>
          </div>
        </header>

        <main className="p-4 sm:p-6 md:p-8 pb-24 md:pb-10 flex-1 max-w-6xl w-full mx-auto">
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

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile dashboard navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-zinc-200/90 bg-white/95 backdrop-blur-md px-2 py-1 grid grid-cols-5"
      >
        {MOBILE_TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = tab.end
            ? location.pathname === tab.to
            : location.pathname.startsWith(tab.to);

          return (
            <NavLink
              key={tab.to}
              to={tab.to}
              end={tab.end}
              className={`relative flex flex-col items-center justify-center py-1.5 rounded-lg text-[10px] font-medium transition-colors ${
                isActive ? 'text-emerald-700' : 'text-zinc-500'
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId="mobile-tab-dot"
                  transition={SPRING_SNAPPY}
                  className="w-5 h-0.5 rounded-full bg-emerald-600 mb-1"
                />
              )}
              <Icon className="w-4 h-4 mb-0.5" />
              <span>{tab.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <CommandPalette apps={apps} isOpen={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </div>
  );
};

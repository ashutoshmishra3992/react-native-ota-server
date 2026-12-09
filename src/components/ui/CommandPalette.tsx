import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import type { AppModel } from '@shared/types';
import {
  ArrowRight,
  BookOpen,
  Copy,
  KeyRound,
  Layers,
  LayoutDashboard,
  Radio,
  Search,
  UploadCloud,
  X,
} from 'lucide-react';
import { useToast } from './ToastProvider';
import { EASE_EXPO } from '../motion/MotionPrimitives';

interface CommandPaletteProps {
  apps: AppModel[];
  isOpen: boolean;
  onClose: () => void;
}

interface CommandItem {
  id: string;
  title: string;
  subtitle: string;
  category: 'Navigation' | 'Applications' | 'Deployment Keys';
  icon: React.ReactNode;
  action: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({ apps, isOpen, onClose }) => {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (isOpen) setQuery('');
  }, [isOpen]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  const items = useMemo<CommandItem[]>(() => {
    const navItems: CommandItem[] = [
      {
        id: 'nav-overview',
        title: 'Overview',
        subtitle: 'Dashboard metrics & recent deployments',
        category: 'Navigation',
        icon: <LayoutDashboard className="w-4 h-4 text-zinc-600" />,
        action: () => navigate('/dashboard'),
      },
      {
        id: 'nav-apps',
        title: 'Applications',
        subtitle: 'Manage apps, suffixes, and keys',
        category: 'Navigation',
        icon: <Layers className="w-4 h-4 text-zinc-600" />,
        action: () => navigate('/dashboard/apps'),
      },
      {
        id: 'nav-releases',
        title: 'Releases & OTA',
        subtitle: 'Rollouts, downloads, and instant rollbacks',
        category: 'Navigation',
        icon: <UploadCloud className="w-4 h-4 text-zinc-600" />,
        action: () => navigate('/dashboard/releases'),
      },
      {
        id: 'nav-keys',
        title: 'REST API & Keys',
        subtitle: 'Generate CI/CD keys and view API reference',
        category: 'Navigation',
        icon: <KeyRound className="w-4 h-4 text-zinc-600" />,
        action: () => navigate('/dashboard/api-keys'),
      },
      {
        id: 'nav-sdk',
        title: 'React Native SDK Guide',
        subtitle: 'RN 0.76+ Bridgeless & Hermes integration',
        category: 'Navigation',
        icon: <BookOpen className="w-4 h-4 text-zinc-600" />,
        action: () => navigate('/dashboard/sdk-guide'),
      },
      {
        id: 'nav-sim',
        title: 'Live Update Simulator',
        subtitle: 'Test update checks & telemetry payloads',
        category: 'Navigation',
        icon: <Radio className="w-4 h-4 text-zinc-600" />,
        action: () => navigate('/dashboard/simulator'),
      },
    ];

    const appItems: CommandItem[] = apps.map((app) => ({
      id: `app-${app.id}`,
      title: app.name,
      subtitle: `${app.basePackageName} • ${app.environments.length} environments`,
      category: 'Applications',
      icon: <Layers className="w-4 h-4 text-emerald-600" />,
      action: () => navigate(`/dashboard/apps/${app.id}`),
    }));

    const keyItems: CommandItem[] = apps.flatMap((app) =>
      app.environments.map((env) => ({
        id: `key-${app.id}-${env.id}`,
        title: `Copy ${app.name} (${env.name}) key`,
        subtitle: env.deploymentKey,
        category: 'Deployment Keys' as const,
        icon: <Copy className="w-4 h-4 text-emerald-600" />,
        action: () => {
          void navigator.clipboard.writeText(env.deploymentKey);
          showToast(`Copied ${app.name} (${env.name}) deployment key`, 'success');
        },
      }))
    );

    return [...navItems, ...appItems, ...keyItems];
  }, [apps, navigate, showToast]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items.slice(0, 10);
    return items
      .filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          item.subtitle.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q)
      )
      .slice(0, 12);
  }, [items, query]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="cmd-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 bg-zinc-950/35 backdrop-blur-[2px] flex items-start justify-center pt-16 sm:pt-24 px-4"
          onClick={onClose}
        >
          <motion.div
            key="cmd-dialog"
            role="dialog"
            aria-modal="true"
            aria-label="Command palette"
            initial={{ opacity: 0, y: -10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.2, ease: EASE_EXPO }}
            className="w-full max-w-lg bg-white border border-zinc-200 rounded-2xl shadow-2xl shadow-zinc-950/10 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2.5 px-4 py-3 border-b border-zinc-100">
              <Search className="w-4 h-4 text-zinc-400 shrink-0" />
              <input
                type="text"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Jump to page, app, or copy deployment key..."
                className="w-full text-sm text-zinc-950 placeholder-zinc-400 focus:outline-none bg-transparent"
              />
              <button
                type="button"
                onClick={onClose}
                className="p-1 rounded-md text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100"
                aria-label="Close command palette"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="max-h-80 overflow-y-auto divide-y divide-zinc-100">
              {filtered.length === 0 ? (
                <p className="p-6 text-center text-xs text-zinc-500">No matching commands.</p>
              ) : (
                filtered.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      item.action();
                      onClose();
                    }}
                    className="w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-zinc-50 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-zinc-50 border border-zinc-200/80 flex items-center justify-center shrink-0">
                        {item.icon}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-zinc-900 truncate">{item.title}</p>
                        <p className="text-[11px] text-zinc-500 font-mono truncate">
                          {item.subtitle}
                        </p>
                      </div>
                    </div>
                    <span className="text-[10px] font-medium text-zinc-400 shrink-0 flex items-center gap-1">
                      {item.category}
                      <ArrowRight className="w-3 h-3" />
                    </span>
                  </button>
                ))
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

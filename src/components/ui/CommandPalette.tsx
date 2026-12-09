import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { AppModel } from '@shared/types';
import {
  Search,
  Layers,
  UploadCloud,
  KeyRound,
  BookOpen,
  Radio,
  LayoutDashboard,
  Copy,
  ArrowRight,
  X,
} from 'lucide-react';
import { useToast } from './ToastProvider';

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
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (isOpen) {
          onClose();
        }
      }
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
        icon: <LayoutDashboard className="w-4 h-4 text-emerald-600" />,
        action: () => navigate('/dashboard'),
      },
      {
        id: 'nav-apps',
        title: 'Applications',
        subtitle: 'Manage apps, suffixes, and keys',
        category: 'Navigation',
        icon: <Layers className="w-4 h-4 text-emerald-600" />,
        action: () => navigate('/dashboard/apps'),
      },
      {
        id: 'nav-releases',
        title: 'Releases & OTA',
        subtitle: 'Rollouts, downloads, and instant rollbacks',
        category: 'Navigation',
        icon: <UploadCloud className="w-4 h-4 text-emerald-600" />,
        action: () => navigate('/dashboard/releases'),
      },
      {
        id: 'nav-keys',
        title: 'REST API & Keys',
        subtitle: 'Generate CI/CD keys and view API reference',
        category: 'Navigation',
        icon: <KeyRound className="w-4 h-4 text-emerald-600" />,
        action: () => navigate('/dashboard/api-keys'),
      },
      {
        id: 'nav-sdk',
        title: 'React Native SDK Guide',
        subtitle: 'RN 0.76+ Bridgeless & Hermes integration',
        category: 'Navigation',
        icon: <BookOpen className="w-4 h-4 text-emerald-600" />,
        action: () => navigate('/dashboard/sdk-guide'),
      },
      {
        id: 'nav-sim',
        title: 'Live Update Simulator',
        subtitle: 'Test update checks & telemetry payloads',
        category: 'Navigation',
        icon: <Radio className="w-4 h-4 text-emerald-600" />,
        action: () => navigate('/dashboard/simulator'),
      },
    ];

    const appItems: CommandItem[] = apps.map((app) => ({
      id: `app-${app.id}`,
      title: app.name,
      subtitle: `${app.basePackageName} • ${app.environments.length} environments`,
      category: 'Applications',
      icon: <Layers className="w-4 h-4 text-teal-600" />,
      action: () => navigate(`/dashboard/apps/${app.id}`),
    }));

    const keyItems: CommandItem[] = apps.flatMap((app) =>
      app.environments.map((env) => ({
        id: `key-${app.id}-${env.id}`,
        title: `Copy ${app.name} (${env.name}) key`,
        subtitle: env.deploymentKey,
        category: 'Deployment Keys' as const,
        icon: <Copy className="w-4 h-4 text-cyan-600" />,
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

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-start justify-center pt-20 px-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        className="w-full max-w-lg bg-white border border-slate-200 rounded-2xl shadow-2xl overflow-hidden animate-scale-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-slate-200">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to page, app, or copy deployment key..."
            className="w-full text-sm text-slate-900 placeholder-slate-400 focus:outline-none bg-transparent"
          />
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100"
            aria-label="Close command palette"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
          {filtered.length === 0 ? (
            <p className="p-6 text-center text-xs text-slate-500">No matching commands.</p>
          ) : (
            filtered.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  item.action();
                  onClose();
                }}
                className="w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0">
                    {item.icon}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900 truncate">{item.title}</p>
                    <p className="text-[11px] text-slate-500 font-mono truncate">{item.subtitle}</p>
                  </div>
                </div>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 shrink-0 flex items-center gap-1">
                  {item.category}
                  <ArrowRight className="w-3 h-3" />
                </span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

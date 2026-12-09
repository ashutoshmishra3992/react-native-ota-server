import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  BookOpen,
  KeyRound,
  Layers,
  LayoutDashboard,
  LogOut,
  Radio,
  UploadCloud,
  X,
  Zap,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { SPRING_SNAPPY } from '../motion/MotionPrimitives';

interface SidebarProps {
  onClose?: () => void;
}

const NAV_LINKS = [
  { to: '/dashboard', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/dashboard/apps', label: 'Applications', icon: Layers, end: false },
  { to: '/dashboard/releases', label: 'Releases', icon: UploadCloud, end: false },
  { to: '/dashboard/api-keys', label: 'API & Keys', icon: KeyRound, end: false },
  { to: '/dashboard/sdk-guide', label: 'SDK Guide', icon: BookOpen, end: false },
  { to: '/dashboard/simulator', label: 'Simulator', icon: Radio, end: false },
];

export const Sidebar: React.FC<SidebarProps> = ({ onClose }) => {
  const { user, logout } = useAuth();
  const location = useLocation();

  return (
    <aside className="w-60 border-r border-zinc-200/80 bg-white flex flex-col justify-between shrink-0 h-screen sticky top-0 z-30">
      <div>
        <div className="h-14 px-5 flex items-center justify-between border-b border-zinc-100">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-zinc-950 flex items-center justify-center">
              <Zap className="w-3.5 h-3.5 text-white fill-white" />
            </div>
            <div className="leading-tight">
              <h1 className="font-semibold text-zinc-950 text-sm tracking-tight">AirOTA</h1>
              <p className="text-[10px] text-zinc-400 font-mono">Control Center</p>
            </div>
          </div>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="md:hidden p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 transition-colors"
              aria-label="Close menu"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <nav className="p-3 space-y-0.5">
          {NAV_LINKS.map((link) => {
            const Icon = link.icon;
            const isActive = link.end
              ? location.pathname === link.to
              : location.pathname.startsWith(link.to);

            return (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.end}
                onClick={onClose}
                className={`relative flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium transition-colors ${
                  isActive ? 'text-zinc-950' : 'text-zinc-500 hover:text-zinc-900'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="sidebar-active-pill"
                    transition={SPRING_SNAPPY}
                    className="absolute inset-0 rounded-lg bg-zinc-100 border border-zinc-200/70 -z-10"
                  />
                )}
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive ? 'text-emerald-600' : 'text-zinc-400'
                  }`}
                />
                <span>{link.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      <div className="p-3 border-t border-zinc-100">
        <div className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg hover:bg-zinc-50 transition-colors">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-7 h-7 rounded-full bg-zinc-900 flex items-center justify-center text-white text-[11px] font-semibold uppercase shrink-0">
              {user?.displayName ? user.displayName.charAt(0) : 'U'}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-zinc-900 truncate">
                {user?.displayName || 'Developer'}
              </p>
              <p className="text-[10px] text-zinc-400 truncate">{user?.email || '—'}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void logout()}
            title="Sign Out"
            aria-label="Sign Out"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </aside>
  );
};

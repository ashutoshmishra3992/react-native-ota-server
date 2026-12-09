import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Menu, X, Zap } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { EASE_EXPO } from '../motion/MotionPrimitives';

export const Navbar: React.FC = () => {
  const { user } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 w-full border-b border-zinc-200/80 bg-white/85 backdrop-blur-md">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2 group">
          <div className="w-7 h-7 rounded-lg bg-zinc-950 flex items-center justify-center group-hover:bg-emerald-600 transition-colors">
            <Zap className="w-3.5 h-3.5 text-white fill-white" />
          </div>
          <span className="font-semibold text-sm tracking-tight text-zinc-950">AirOTA</span>
          <span className="text-[10px] px-1.5 py-0.5 rounded font-mono text-zinc-500 bg-zinc-100 border border-zinc-200/70">
            v2.0
          </span>
        </Link>

        <nav className="hidden md:flex items-center gap-7 text-xs font-medium text-zinc-500">
          <a href="/#features" className="hover:text-zinc-950 transition-colors">
            Features
          </a>
          <a href="/#architecture" className="hover:text-zinc-950 transition-colors">
            How It Works
          </a>
          <a href="/#rest-api" className="hover:text-zinc-950 transition-colors">
            REST API
          </a>
          <Link to="/docs" className="hover:text-zinc-950 transition-colors text-zinc-900">
            Docs
          </Link>
        </nav>

        <div className="hidden sm:flex items-center gap-2">
          {user ? (
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-zinc-950 hover:bg-zinc-800 text-white font-medium text-xs transition-colors"
            >
              Dashboard
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                className="text-xs font-medium text-zinc-600 hover:text-zinc-950 px-3 py-1.5 transition-colors"
              >
                Sign In
              </Link>
              <Link
                to="/signup"
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-zinc-950 hover:bg-zinc-800 text-white font-medium text-xs transition-colors"
              >
                Get Started
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </>
          )}
        </div>

        <div className="flex md:hidden items-center gap-2">
          <Link
            to={user ? '/dashboard' : '/login'}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-zinc-950 text-white font-medium text-xs"
          >
            {user ? 'Dashboard' : 'Sign In'}
          </Link>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="p-1.5 rounded-lg text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100 transition-colors"
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2, ease: EASE_EXPO }}
            className="md:hidden overflow-hidden border-t border-zinc-200/80 bg-white"
          >
            <div className="px-4 py-3 space-y-1">
              <a
                href="/#features"
                onClick={() => setMobileMenuOpen(false)}
                className="block px-3 py-2 rounded-lg text-xs font-medium text-zinc-700 hover:bg-zinc-50"
              >
                Features
              </a>
              <a
                href="/#architecture"
                onClick={() => setMobileMenuOpen(false)}
                className="block px-3 py-2 rounded-lg text-xs font-medium text-zinc-700 hover:bg-zinc-50"
              >
                How It Works
              </a>
              <a
                href="/#rest-api"
                onClick={() => setMobileMenuOpen(false)}
                className="block px-3 py-2 rounded-lg text-xs font-medium text-zinc-700 hover:bg-zinc-50"
              >
                REST API
              </a>
              <Link
                to="/docs"
                onClick={() => setMobileMenuOpen(false)}
                className="block px-3 py-2 rounded-lg text-xs font-semibold text-emerald-700 bg-emerald-50/70"
              >
                Developer Docs (REST &amp; SDK)
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
};

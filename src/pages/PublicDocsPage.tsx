import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Code2, Terminal } from 'lucide-react';
import { Navbar } from '../components/layout/Navbar';
import { CodeBlock } from '../components/ui/CodeBlock';
import { useAuth } from '../context/AuthContext';
import {
  buildPresignUploadCurl,
  buildPushReleaseCurl,
  buildRnHookSnippet,
  buildRollbackCurl,
  buildUpdateCheckCurl,
  RN_ANDROID_KT_SNIPPET,
  RN_IOS_SWIFT_SNIPPET,
  UPDATE_CHECK_RESPONSE_SAMPLE,
} from '../features/docs/docsContent';
import { EASE_EXPO, SPRING_SNAPPY } from '../components/motion/MotionPrimitives';

interface PublicDocsPageProps {
  defaultTab?: 'sdk' | 'api';
}

export const PublicDocsPage: React.FC<PublicDocsPageProps> = ({ defaultTab = 'api' }) => {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const [activeTab, setActiveTab] = useState<'sdk' | 'api'>(
    tabParam === 'sdk' || tabParam === 'api' ? tabParam : defaultTab
  );

  useEffect(() => {
    if (tabParam === 'sdk' || tabParam === 'api') {
      setActiveTab(tabParam);
    } else {
      setActiveTab(defaultTab);
    }
  }, [tabParam, defaultTab]);

  const setTab = (tab: 'sdk' | 'api') => {
    setActiveTab(tab);
    setSearchParams({ tab });
  };

  const baseUrl =
    typeof window !== 'undefined' ? window.location.origin : 'https://airota-server-83921.web.app';

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-zinc-950 flex flex-col">
      <Navbar />

      <div className="border-b border-zinc-200/80 bg-white pt-8 pb-0 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto">
          <p className="text-[11px] font-mono font-semibold uppercase tracking-widest text-emerald-600 mb-2">
            Documentation
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-zinc-950 tracking-tight">
            AirOTA Developer Documentation
          </h1>
          <p className="text-zinc-600 text-xs sm:text-sm mt-1.5 max-w-xl">
            Integrate OTA updates into React Native 0.76+ apps or automate CI/CD releases via REST.
          </p>

          <div className="flex items-center gap-6 mt-6">
            {[
              { id: 'api' as const, label: 'REST API Reference', icon: Terminal },
              { id: 'sdk' as const, label: 'React Native SDK Integration', icon: Code2 },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setTab(tab.id)}
                  className={`relative pb-3 text-xs sm:text-sm font-medium transition-colors flex items-center gap-1.5 ${
                    active ? 'text-zinc-950' : 'text-zinc-500 hover:text-zinc-900'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                  {active && (
                    <motion.span
                      layoutId="public-docs-tab-underline"
                      transition={SPRING_SNAPPY}
                      className="absolute bottom-0 inset-x-0 h-0.5 bg-zinc-950"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8 w-full min-w-0 flex-1 overflow-x-hidden">
        <AnimatePresence mode="wait">
          {activeTab === 'api' ? (
            <motion.div
              key="api"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18, ease: EASE_EXPO }}
              className="space-y-5"
            >
              <div className="bg-white border border-zinc-200/90 rounded-2xl p-5">
                <h2 className="text-sm font-semibold text-zinc-950">REST API Overview</h2>
                <p className="text-xs text-zinc-600 mt-1.5 leading-relaxed">
                  Public update checks authenticate via environment{' '}
                  <code className="font-mono text-zinc-900">deploymentKey</code>; CI/CD management endpoints use SHA-256 hashed{' '}
                  <code className="font-mono text-zinc-900">ota_live_sec_*</code> keys.
                </p>
              </div>

              <div className="bg-white border border-zinc-200/90 rounded-2xl p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                      GET
                    </span>
                    <span className="font-mono text-xs sm:text-sm font-medium text-zinc-900">
                      /api/v1/updates/check
                    </span>
                  </div>
                  <span className="text-[11px] text-zinc-500">Public Client Endpoint</span>
                </div>
                <CodeBlock label="cURL" code={buildUpdateCheckCurl(baseUrl)} />
                <CodeBlock
                  label="Response (200 OK)"
                  code={UPDATE_CHECK_RESPONSE_SAMPLE}
                  accent="emerald"
                />
              </div>

              <div className="bg-white border border-zinc-200/90 rounded-2xl p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-zinc-100 text-zinc-700 border border-zinc-200">
                      POST
                    </span>
                    <span className="font-mono text-xs sm:text-sm font-medium text-zinc-900">
                      /api/v1/apps/:appId/uploads/presign
                    </span>
                  </div>
                  <span className="text-[11px] text-zinc-500">User API Key</span>
                </div>
                <CodeBlock label="cURL" code={buildPresignUploadCurl(baseUrl)} />
              </div>

              <div className="bg-white border border-zinc-200/90 rounded-2xl p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-zinc-100 text-zinc-700 border border-zinc-200">
                      POST
                    </span>
                    <span className="font-mono text-xs sm:text-sm font-medium text-zinc-900">
                      /api/v1/apps/:appId/releases
                    </span>
                  </div>
                  <span className="text-[11px] text-zinc-500">User API Key</span>
                </div>
                <CodeBlock label="cURL" code={buildPushReleaseCurl(baseUrl)} />
              </div>

              <div className="bg-white border border-zinc-200/90 rounded-2xl p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                      POST
                    </span>
                    <span className="font-mono text-xs sm:text-sm font-medium text-zinc-900 break-all">
                      /api/v1/apps/:appId/releases/:releaseId/rollback
                    </span>
                  </div>
                  <span className="text-[11px] text-zinc-500">User API Key</span>
                </div>
                <CodeBlock label="cURL" code={buildRollbackCurl(baseUrl)} />
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="sdk"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18, ease: EASE_EXPO }}
              className="space-y-5"
            >
              <div className="bg-white border border-zinc-200/90 rounded-2xl p-5 space-y-3">
                <h2 className="text-sm font-semibold text-zinc-950">1. TypeScript Updater Hook</h2>
                <CodeBlock label="useOtaUpdater.ts" code={buildRnHookSnippet(baseUrl)} />
              </div>

              <div className="bg-white border border-zinc-200/90 rounded-2xl p-5 space-y-3">
                <h2 className="text-sm font-semibold text-zinc-950">
                  2. Android New Architecture Override (MainApplication.kt)
                </h2>
                <CodeBlock label="MainApplication.kt" code={RN_ANDROID_KT_SNIPPET} />
              </div>

              <div className="bg-white border border-zinc-200/90 rounded-2xl p-5 space-y-3">
                <h2 className="text-sm font-semibold text-zinc-950">
                  3. iOS Bridgeless Override (AppDelegate.swift)
                </h2>
                <CodeBlock label="AppDelegate.swift" code={RN_IOS_SWIFT_SNIPPET} />
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="mt-10 p-5 rounded-2xl bg-white border border-zinc-200/90 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-zinc-950">
              Ready to deploy your first OTA update?
            </h3>
            <p className="text-xs text-zinc-500 mt-0.5">
              Create your apps, rotate deployment keys, and test updates in the Live Simulator.
            </p>
          </div>
          <Link
            to={user ? '/dashboard' : '/signup'}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white font-medium text-xs shrink-0 transition-colors"
          >
            {user ? 'Open Dashboard' : 'Get Started Free'}
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </main>
    </div>
  );
};

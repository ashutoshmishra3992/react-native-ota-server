import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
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
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col selection:bg-emerald-500 selection:text-white">
      <Navbar />

      <div className="border-b border-slate-200 bg-white py-10 px-4 sm:px-6 lg:px-8 shadow-sm">
        <div className="max-w-5xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 text-xs font-semibold mb-3 border border-emerald-200">
            <Terminal className="w-3.5 h-3.5 text-emerald-600" />
            <span>Developer Documentation & Integration Guides</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
            AirOTA Developer Documentation
          </h1>
          <p className="text-slate-600 text-sm sm:text-base mt-2 max-w-2xl">
            Integrate over-the-air updates into React Native 0.76+ apps or automate CI/CD releases via the REST API.
          </p>

          <div className="flex items-center gap-4 mt-8 border-b border-slate-200">
            <button
              type="button"
              onClick={() => setTab('api')}
              className={`pb-3 px-1 text-sm font-bold border-b-2 transition-all flex items-center gap-2 ${
                activeTab === 'api'
                  ? 'border-emerald-600 text-emerald-700'
                  : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
            >
              <Terminal className="w-4 h-4" />
              REST API Reference
            </button>
            <button
              type="button"
              onClick={() => setTab('sdk')}
              className={`pb-3 px-1 text-sm font-bold border-b-2 transition-all flex items-center gap-2 ${
                activeTab === 'sdk'
                  ? 'border-emerald-600 text-emerald-700'
                  : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
            >
              <Code2 className="w-4 h-4" />
              React Native SDK Integration
            </button>
          </div>
        </div>
      </div>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 w-full flex-1">
        {activeTab === 'api' ? (
          <div className="space-y-8 animate-fade-in">
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
              <h2 className="text-xl font-bold text-slate-900">REST API Overview</h2>
              <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                AirOTA runs on Firebase Cloud Functions v2 and Firestore, separating public device update checks (<code className="font-mono text-emerald-700">deploymentKey</code>) from SHA-256 hashed CI/CD management tokens (<code className="font-mono text-cyan-700">ota_live_sec_*</code>).
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-sm">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2.5">
                  <span className="px-2.5 py-1 rounded-md text-xs font-mono font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                    GET
                  </span>
                  <span className="font-mono text-sm font-semibold text-slate-900">
                    /api/v1/updates/check
                  </span>
                </div>
                <span className="text-xs text-cyan-700 bg-cyan-50 border border-cyan-200 px-2 py-0.5 rounded-md">
                  Public Client Endpoint
                </span>
              </div>
              <CodeBlock label="cURL" code={buildUpdateCheckCurl(baseUrl)} />
              <CodeBlock
                label="Response (200 OK)"
                code={UPDATE_CHECK_RESPONSE_SAMPLE}
                accent="emerald"
              />
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-sm">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2.5">
                  <span className="px-2.5 py-1 rounded-md text-xs font-mono font-bold bg-cyan-50 text-cyan-800 border border-cyan-200">
                    POST
                  </span>
                  <span className="font-mono text-sm font-semibold text-slate-900">
                    /api/v1/apps/:appId/uploads/presign
                  </span>
                </div>
                <span className="text-xs text-slate-500">Requires User API Key</span>
              </div>
              <CodeBlock label="cURL" code={buildPresignUploadCurl(baseUrl)} />
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-sm">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2.5">
                  <span className="px-2.5 py-1 rounded-md text-xs font-mono font-bold bg-cyan-50 text-cyan-800 border border-cyan-200">
                    POST
                  </span>
                  <span className="font-mono text-sm font-semibold text-slate-900">
                    /api/v1/apps/:appId/releases
                  </span>
                </div>
                <span className="text-xs text-slate-500">Requires User API Key</span>
              </div>
              <CodeBlock label="cURL" code={buildPushReleaseCurl(baseUrl)} />
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-sm">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2.5">
                  <span className="px-2.5 py-1 rounded-md text-xs font-mono font-bold bg-rose-50 text-rose-800 border border-rose-200">
                    POST
                  </span>
                  <span className="font-mono text-sm font-semibold text-slate-900">
                    /api/v1/apps/:appId/releases/:releaseId/rollback
                  </span>
                </div>
                <span className="text-xs text-slate-500">Requires User API Key</span>
              </div>
              <CodeBlock label="cURL" code={buildRollbackCurl(baseUrl)} />
            </div>
          </div>
        ) : (
          <div className="space-y-6 animate-fade-in">
            <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-sm">
              <h2 className="text-lg font-bold text-slate-900">1. TypeScript Updater Hook</h2>
              <CodeBlock label="useOtaUpdater.ts" code={buildRnHookSnippet(baseUrl)} />
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-sm">
              <h2 className="text-lg font-bold text-slate-900">
                2. Android New Architecture Override (MainApplication.kt)
              </h2>
              <CodeBlock label="MainApplication.kt" code={RN_ANDROID_KT_SNIPPET} />
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-sm">
              <h2 className="text-lg font-bold text-slate-900">
                3. iOS Bridgeless Override (AppDelegate.swift)
              </h2>
              <CodeBlock label="AppDelegate.swift" code={RN_IOS_SWIFT_SNIPPET} />
            </div>
          </div>
        )}

        <div className="mt-12 p-6 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-bold text-emerald-950">Ready to deploy your first OTA update?</h3>
            <p className="text-xs text-emerald-800 mt-0.5">
              Create your apps, rotate deployment keys, and test updates in the Live Simulator.
            </p>
          </div>
          <Link
            to={user ? '/dashboard' : '/signup'}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs shrink-0"
          >
            {user ? 'Open Dashboard' : 'Get Started Free'}
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </main>
    </div>
  );
};

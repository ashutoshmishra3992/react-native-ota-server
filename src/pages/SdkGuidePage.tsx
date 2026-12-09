import React from 'react';
import { Code2, ShieldCheck, Sparkles } from 'lucide-react';
import { CodeBlock } from '../components/ui/CodeBlock';
import {
  buildRnHookSnippet,
  RN_ANDROID_KT_SNIPPET,
  RN_CLI_CICD_SNIPPET,
  RN_IOS_SWIFT_SNIPPET,
} from '../features/docs/docsContent';

export const SdkGuidePage: React.FC = () => {
  const baseUrl =
    typeof window !== 'undefined' ? window.location.origin : 'https://airota-server-83921.web.app';

  return (
    <div className="space-y-8 animate-fade-in max-w-5xl mx-auto">
      <div>
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 text-xs font-semibold mb-2 border border-emerald-200">
          <Code2 className="w-3.5 h-3.5 text-emerald-600" />
          <span>Integration Guide • React Native 0.76+</span>
        </div>
        <h2 className="text-3xl font-extrabold text-slate-900 tracking-tight">
          React Native Client Integration
        </h2>
        <p className="text-sm text-slate-600 mt-1">
          Copy-pasteable TypeScript hook and native overrides for Bridgeless / New Architecture and Hermes.
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3 shadow-sm">
        <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-emerald-600" />
          New Architecture & Hermes Compatibility
        </h3>
        <ul className="text-xs text-slate-600 space-y-1.5 list-disc list-inside">
          <li>
            <strong className="text-slate-900">JS & Assets Only:</strong> OTA updates replace the JS bundle and Metro assets; native module or manifest changes still require a store binary release gated by{' '}
            <code className="text-emerald-800 font-mono bg-slate-100 px-1 rounded">targetAppVersion</code>.
          </li>
          <li>
            <strong className="text-slate-900">Hermes Bytecode Parity:</strong> Compile{' '}
            <code className="text-emerald-800 font-mono bg-slate-100 px-1 rounded">.hbc</code> bundles using the exact React Native / Hermes toolchain version embedded in the target binary.
          </li>
          <li className="flex items-start gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
            <span>
              <strong className="text-slate-900">SHA-256 Verification:</strong> Verify the downloaded archive digest against{' '}
              <code className="text-emerald-800 font-mono bg-slate-100 px-1 rounded">bundleHash</code> before extracting or swapping the active bundle.
            </span>
          </li>
        </ul>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-sm">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <span className="w-6 h-6 rounded-full bg-emerald-50 text-emerald-800 font-bold text-xs flex items-center justify-center border border-emerald-200">
            1
          </span>
          <h4 className="text-sm font-bold text-slate-900">
            React Native Updater Hook (TypeScript)
          </h4>
        </div>
        <p className="text-xs text-slate-500">
          Verifies SHA-256 checksums, extracts <code className="font-mono">.zip</code> asset bundles, and reports telemetry to <code className="font-mono">/api/v1/updates/report</code>.
        </p>
        <CodeBlock label="useOtaUpdater.ts" code={buildRnHookSnippet(baseUrl)} />
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-sm">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <span className="w-6 h-6 rounded-full bg-emerald-50 text-emerald-800 font-bold text-xs flex items-center justify-center border border-emerald-200">
            2
          </span>
          <h4 className="text-sm font-bold text-slate-900">
            Android Bundle Override (<code className="text-emerald-700 font-mono">MainApplication.kt</code>)
          </h4>
        </div>
        <CodeBlock label="MainApplication.kt" code={RN_ANDROID_KT_SNIPPET} />
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-sm">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <span className="w-6 h-6 rounded-full bg-emerald-50 text-emerald-800 font-bold text-xs flex items-center justify-center border border-emerald-200">
            3
          </span>
          <h4 className="text-sm font-bold text-slate-900">
            iOS Bundle Override (<code className="text-emerald-700 font-mono">AppDelegate.swift</code>)
          </h4>
        </div>
        <CodeBlock label="AppDelegate.swift" code={RN_IOS_SWIFT_SNIPPET} />
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-sm">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <span className="w-6 h-6 rounded-full bg-emerald-50 text-emerald-800 font-bold text-xs flex items-center justify-center border border-emerald-200">
            4
          </span>
          <h4 className="text-sm font-bold text-slate-900">
            CI/CD Bundling, Presigned Upload & Release Script
          </h4>
        </div>
        <CodeBlock label="deploy-ota.sh" code={RN_CLI_CICD_SNIPPET} />
      </div>
    </div>
  );
};

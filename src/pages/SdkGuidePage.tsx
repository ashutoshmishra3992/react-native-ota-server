import React from 'react';
import { ShieldCheck } from 'lucide-react';
import { CodeBlock } from '../components/ui/CodeBlock';
import { PageTransition } from '../components/motion/MotionPrimitives';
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
    <PageTransition className="space-y-6 max-w-4xl">
      <div>
        <h2 className="text-xl sm:text-2xl font-bold text-zinc-950 tracking-tight">
          React Native Client Integration
        </h2>
        <p className="text-xs text-zinc-500 mt-1">
          RN 0.76+ Bridgeless / New Architecture &amp; Hermes compatible integration guide.
        </p>
      </div>

      <div className="bg-white border border-zinc-200/90 rounded-2xl p-5 space-y-2.5">
        <div className="flex items-center gap-2 text-xs font-semibold text-zinc-950">
          <ShieldCheck className="w-4 h-4 text-emerald-600" />
          <span>New Architecture &amp; Hermes Parity Checklist</span>
        </div>
        <ul className="text-xs text-zinc-600 space-y-1.5 list-disc list-inside leading-relaxed">
          <li>
            <strong className="text-zinc-900">JS &amp; Assets Only:</strong> Gate native module changes behind{' '}
            <code className="font-mono text-zinc-900 bg-zinc-100 px-1 rounded">targetAppVersion</code>.
          </li>
          <li>
            <strong className="text-zinc-900">Hermes Bytecode Parity:</strong> Compile{' '}
            <code className="font-mono text-zinc-900 bg-zinc-100 px-1 rounded">.hbc</code> using the exact RN toolchain version shipped in the binary.
          </li>
          <li>
            <strong className="text-zinc-900">SHA-256 Verification:</strong> Verify{' '}
            <code className="font-mono text-zinc-900 bg-zinc-100 px-1 rounded">bundleHash</code> before extracting or swapping the active bundle.
          </li>
        </ul>
      </div>

      <div className="bg-white border border-zinc-200/90 rounded-2xl p-5 space-y-3">
        <h3 className="text-sm font-semibold text-zinc-950">1. TypeScript Updater Hook</h3>
        <CodeBlock label="useOtaUpdater.ts" code={buildRnHookSnippet(baseUrl)} />
      </div>

      <div className="bg-white border border-zinc-200/90 rounded-2xl p-5 space-y-3">
        <h3 className="text-sm font-semibold text-zinc-950">
          2. Android Bundle Override (MainApplication.kt)
        </h3>
        <CodeBlock label="MainApplication.kt" code={RN_ANDROID_KT_SNIPPET} />
      </div>

      <div className="bg-white border border-zinc-200/90 rounded-2xl p-5 space-y-3">
        <h3 className="text-sm font-semibold text-zinc-950">
          3. iOS Bundle Override (AppDelegate.swift)
        </h3>
        <CodeBlock label="AppDelegate.swift" code={RN_IOS_SWIFT_SNIPPET} />
      </div>

      <div className="bg-white border border-zinc-200/90 rounded-2xl p-5 space-y-3">
        <h3 className="text-sm font-semibold text-zinc-950">
          4. CI/CD Bundling &amp; Presigned Upload Script
        </h3>
        <CodeBlock label="deploy-ota.sh" code={RN_CLI_CICD_SNIPPET} />
      </div>
    </PageTransition>
  );
};

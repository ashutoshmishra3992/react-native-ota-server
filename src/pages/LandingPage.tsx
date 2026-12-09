import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { matchesAppVersion } from '@shared/versioning';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  FileArchive,
  GitBranch,
  KeyRound,
  Layers,
  Lock,
  Radio,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Terminal,
  UploadCloud,
  Zap,
} from 'lucide-react';
import { Navbar } from '../components/layout/Navbar';
import { CodeBlock } from '../components/ui/CodeBlock';
import { useAuth } from '../context/AuthContext';
import {
  buildPresignUploadCurl,
  buildPushReleaseCurl,
  buildRollbackCurl,
  buildUpdateCheckCurl,
  UPDATE_CHECK_RESPONSE_SAMPLE,
} from '../features/docs/docsContent';

type ApiEndpointId = 'check' | 'presign' | 'push' | 'rollback';

const DEMO_CHANNELS = [
  {
    id: 'development',
    label: 'Development',
    suffix: '.development',
    key: 'dep_dev_7a91c4e0',
    targetSemver: '^1.0.0',
    bundleName: 'index.android.bundle',
  },
  {
    id: 'staging',
    label: 'Staging',
    suffix: '.staging',
    key: 'dep_stage_3b80f219',
    targetSemver: '^1.2.0',
    bundleName: 'bundle.zip',
  },
  {
    id: 'production',
    label: 'Production',
    suffix: '',
    key: 'dep_prod_9934ea12',
    targetSemver: '^1.0.0',
    bundleName: 'hermes.bundle.zip',
  },
] as const;

const DEVICE_BUCKET = 18;

export const LandingPage: React.FC = () => {
  const { user } = useAuth();
  const targetCta = user ? '/dashboard' : '/signup';

  // Interactive Hero OTA Playground state
  const [heroChannelId, setHeroChannelId] = useState<'development' | 'staging' | 'production'>(
    'production'
  );
  const [heroBinaryVersion, setHeroBinaryVersion] = useState<'1.0.0' | '1.2.0' | '2.0.0'>('1.2.0');
  const [heroRollout, setHeroRollout] = useState<number>(25);
  const [copiedCli, setCopiedCli] = useState(false);

  // Interactive Bento state
  const [bentoPlatform, setBentoPlatform] = useState<'android' | 'ios'>('ios');

  // Split-pane API explorer state
  const [activeApi, setActiveApi] = useState<ApiEndpointId>('check');

  const baseUrl =
    typeof window !== 'undefined' ? window.location.origin : 'https://airota-server-83921.web.app';

  const activeChannel =
    DEMO_CHANNELS.find((c) => c.id === heroChannelId) ?? DEMO_CHANNELS[2];

  const heroEvaluation = useMemo(() => {
    const versionMatches = matchesAppVersion(heroBinaryVersion, activeChannel.targetSemver);
    const inCohort = DEVICE_BUCKET < heroRollout;
    const isAvailable = versionMatches && inCohort;

    const reason = !versionMatches
      ? `Binary v${heroBinaryVersion} does not satisfy ${activeChannel.targetSemver}`
      : !inCohort
      ? `Device bucket ${DEVICE_BUCKET} is outside ${heroRollout}% rollout`
      : `Matched ${activeChannel.targetSemver} • Bucket ${DEVICE_BUCKET} < ${heroRollout}%`;

    return { versionMatches, inCohort, isAvailable, reason };
  }, [heroBinaryVersion, activeChannel.targetSemver, heroRollout]);

  const cliSnippet =
    'npx react-native bundle --platform android --dev false --entry-file index.js --bundle-output ./dist/index.android.bundle';

  const handleCopyCli = async () => {
    try {
      await navigator.clipboard.writeText(cliSnippet);
      setCopiedCli(true);
      setTimeout(() => setCopiedCli(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const apiOptions: {
    id: ApiEndpointId;
    method: 'GET' | 'POST';
    path: string;
    title: string;
    summary: string;
    badgeClass: string;
  }[] = [
    {
      id: 'check',
      method: 'GET',
      path: '/api/v1/updates/check',
      title: 'Check for OTA Update',
      summary: 'O(1) deployment key lookup, semver range check, and rollout cohort evaluation.',
      badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    },
    {
      id: 'presign',
      method: 'POST',
      path: '/api/v1/apps/:appId/uploads/presign',
      title: 'Generate Signed Upload URL',
      summary: 'Issue a short-lived GCS v4 PUT URL for direct CI/CD bundle uploads.',
      badgeClass: 'bg-cyan-50 text-cyan-700 border-cyan-200',
    },
    {
      id: 'push',
      method: 'POST',
      path: '/api/v1/apps/:appId/releases',
      title: 'Publish Release Metadata',
      summary: 'Register bundle hash, target semver, mandatory flag, and rollout percentage.',
      badgeClass: 'bg-teal-50 text-teal-700 border-teal-200',
    },
    {
      id: 'rollback',
      method: 'POST',
      path: '/api/v1/apps/:appId/releases/:id/rollback',
      title: 'Atomic Platform Rollback',
      summary: 'Roll back a faulty update and reactivate the prior release for that platform.',
      badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
    },
  ];

  return (
    <div className="min-h-screen bg-white text-slate-900 flex flex-col selection:bg-emerald-500 selection:text-white">
      <Navbar />

      {/* Product-Led Split Hero */}
      <section className="relative overflow-hidden border-b border-slate-200 bg-white">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,#e2e8f0_1px,transparent_1px),linear-gradient(to_bottom,#e2e8f0_1px,transparent_1px)] bg-[size:48px_48px] opacity-35 [mask-image:radial-gradient(ellipse_75%_60%_at_50%_0%,#000_65%,transparent_100%)]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[900px] h-[420px] bg-[radial-gradient(ellipse_at_center,rgba(16,185,129,0.12),transparent_70%)]"
        />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 pb-20 lg:pt-20 lg:pb-24 relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-center">
            {/* Hero Copy */}
            <div className="lg:col-span-6 space-y-7">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-100 border border-slate-200 text-slate-700 text-xs font-medium">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <span>React Native 0.76+ • Hermes & New Architecture Ready</span>
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-[3.5rem] font-extrabold tracking-tight text-slate-900 leading-[1.06]">
                Deploy React Native updates in{' '}
                <span className="bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-600 bg-clip-text text-transparent">
                  seconds
                </span>
                , not store cycles.
              </h1>

              <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
                Ship JS bundles, Hermes bytecode, and assets directly to user devices. Built on Firebase with O(1) key resolution, SHA-256 verification, staged rollouts, and platform-safe rollbacks.
              </p>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <Link
                  to={targetCta}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm transition-all shadow-sm shadow-emerald-600/20"
                >
                  {user ? 'Open Dashboard' : 'Start Deploying Free'}
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/docs"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 hover:border-slate-300 text-slate-800 font-semibold text-sm transition-all"
                >
                  <Terminal className="w-4 h-4 text-emerald-600" />
                  SDK & REST API Docs
                </Link>
              </div>

              {/* Quick CLI Copy Bar */}
              <div className="pt-2">
                <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 font-mono text-xs text-slate-700 max-w-xl">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-emerald-600 font-bold select-none">$</span>
                    <span className="truncate">{cliSnippet}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopyCli()}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-white border border-slate-200 text-slate-600 hover:text-slate-900 text-[11px] font-sans font-semibold shrink-0 transition-colors"
                    aria-label="Copy bundle command"
                  >
                    {copiedCli ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-600" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        Copy
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-1 text-xs text-slate-500 font-medium">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  Zero Store Review Wait
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  SHA-256 Verified
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  MIT Open Source
                </span>
              </div>
            </div>

            {/* Interactive Product Demo Widget */}
            <div className="lg:col-span-6">
              <div className="rounded-2xl border border-slate-200 bg-white shadow-xl shadow-slate-200/60 overflow-hidden">
                {/* Window Chrome */}
                <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-slate-300" />
                      <span className="w-2.5 h-2.5 rounded-full bg-slate-300" />
                      <span className="w-2.5 h-2.5 rounded-full bg-slate-300" />
                    </div>
                    <span className="ml-2 text-[11px] font-mono font-semibold text-slate-600">
                      Live OTA Decision Engine
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-mono font-semibold">
                    <Radio className="w-3 h-3" /> Interactive
                  </span>
                </div>

                {/* Controls */}
                <div className="p-5 space-y-4 border-b border-slate-200 bg-white">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                        Channel
                      </span>
                      <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200/80">
                        {DEMO_CHANNELS.map((ch) => (
                          <button
                            key={ch.id}
                            type="button"
                            onClick={() => setHeroChannelId(ch.id)}
                            className={`py-1.5 px-2 rounded-lg text-[11px] font-semibold transition-all ${
                              heroChannelId === ch.id
                                ? 'bg-white text-slate-900 shadow-sm'
                                : 'text-slate-500 hover:text-slate-800'
                            }`}
                          >
                            {ch.label === 'Development'
                              ? 'Dev'
                              : ch.label === 'Staging'
                              ? 'Stage'
                              : 'Prod'}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                        Installed Binary Version
                      </span>
                      <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200/80">
                        {(['1.0.0', '1.2.0', '2.0.0'] as const).map((ver) => (
                          <button
                            key={ver}
                            type="button"
                            onClick={() => setHeroBinaryVersion(ver)}
                            className={`py-1.5 px-2 rounded-lg text-[11px] font-mono font-semibold transition-all ${
                              heroBinaryVersion === ver
                                ? 'bg-white text-emerald-700 shadow-sm'
                                : 'text-slate-500 hover:text-slate-800'
                            }`}
                          >
                            v{ver}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Staged Rollout Threshold (Device Bucket: #{DEVICE_BUCKET})
                      </span>
                      <span className="text-xs font-mono font-bold text-emerald-700">
                        {heroRollout}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min="5"
                      max="100"
                      step="5"
                      value={heroRollout}
                      onChange={(e) => setHeroRollout(Number(e.target.value))}
                      aria-label="Rollout threshold percentage"
                      className="w-full accent-emerald-600 cursor-pointer"
                    />
                  </div>
                </div>

                {/* Simulated HTTP Response */}
                <div className="p-5 bg-slate-900 text-slate-200 font-mono text-xs space-y-3">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="text-slate-400 truncate">
                      GET /api/v1/updates/check?key={activeChannel.key}&amp;appVersion=
                      {heroBinaryVersion}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded font-bold shrink-0 ${
                        heroEvaluation.isAvailable
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                          : 'bg-slate-800 text-slate-300 border border-slate-700'
                      }`}
                    >
                      {heroEvaluation.isAvailable ? 'UPDATE READY' : 'NO UPDATE'}
                    </span>
                  </div>

                  <pre className="text-[11px] leading-relaxed overflow-x-auto text-emerald-400">
                    {JSON.stringify(
                      heroEvaluation.isAvailable
                        ? {
                            isAvailable: true,
                            updateId: `rel_${activeChannel.id}_042`,
                            fileName: activeChannel.bundleName,
                            targetAppVersion: activeChannel.targetSemver,
                            bundleHash: '3f786850...456c21cf',
                            rolloutBucket: DEVICE_BUCKET,
                          }
                        : {
                            isAvailable: false,
                            reason: heroEvaluation.reason,
                            targetAppVersion: activeChannel.targetSemver,
                            rolloutBucket: DEVICE_BUCKET,
                          },
                      null,
                      2
                    )}
                  </pre>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Architecture Strip */}
      <section className="border-b border-slate-200 bg-slate-50/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 grid grid-cols-2 lg:grid-cols-4 gap-6 text-left">
          <div>
            <p className="text-xs font-mono font-bold text-emerald-700">O(1) LOOKUP</p>
            <p className="text-xs text-slate-600 mt-1">
              Indexed <code className="font-mono text-slate-800">deployment_keys</code> avoid collection scans.
            </p>
          </div>
          <div>
            <p className="text-xs font-mono font-bold text-emerald-700">SHA-256 INTEGRITY</p>
            <p className="text-xs text-slate-600 mt-1">
              Every bundle and CI/CD API key is cryptographically hashed.
            </p>
          </div>
          <div>
            <p className="text-xs font-mono font-bold text-emerald-700">SEMVER GATED</p>
            <p className="text-xs text-slate-600 mt-1">
              Protects native TurboModules &amp; Hermes bytecode parity.
            </p>
          </div>
          <div>
            <p className="text-xs font-mono font-bold text-emerald-700">TENANT ISOLATED</p>
            <p className="text-xs text-slate-600 mt-1">
              Owner-verified APIs, Firestore rules, and Storage buckets.
            </p>
          </div>
        </div>
      </section>

      {/* Asymmetric 12-Column Bento Grid */}
      <section id="features" className="scroll-mt-16 py-20 border-b border-slate-200 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-12">
            <span className="text-xs font-mono font-bold uppercase tracking-widest text-emerald-700">
              Platform Design
            </span>
            <h2 className="mt-2 text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
              Engineered for zero-surprise mobile releases
            </h2>
            <p className="mt-3 text-sm sm:text-base text-slate-600 leading-relaxed">
              Every primitive in AirOTA—from ZIP archive inspection to platform-isolated rollbacks—prevents broken builds from reaching production fleets.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Bento 1 (7 cols): Platform-Isolated Rollbacks */}
            <div className="lg:col-span-7 p-6 rounded-2xl bg-slate-50/70 border border-slate-200 flex flex-col justify-between gap-6">
              <div>
                <div className="flex items-center justify-between gap-3 mb-3">
                  <div className="inline-flex items-center gap-2 text-xs font-bold text-slate-900">
                    <div className="w-8 h-8 rounded-lg bg-white border border-slate-200 flex items-center justify-center">
                      <RotateCcw className="w-4 h-4 text-emerald-600" />
                    </div>
                    <span>Platform-Isolated Rollbacks &amp; Staged Rollouts</span>
                  </div>
                  <div className="inline-flex rounded-lg bg-white border border-slate-200 p-0.5 text-[11px] font-semibold">
                    {(['ios', 'android'] as const).map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setBentoPlatform(p)}
                        className={`px-2.5 py-1 rounded-md uppercase font-mono transition-colors ${
                          bentoPlatform === p
                            ? 'bg-emerald-600 text-white'
                            : 'text-slate-500 hover:text-slate-900'
                        }`}
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed max-w-xl">
                  Roll back a bad release in one Firestore transaction. AirOTA strictly scopes reactivation to the matching app, environment, and platform—so an iOS rollback never revives an Android bundle.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 font-mono text-[11px]">
                <div className="p-3 rounded-xl bg-white border border-slate-200">
                  <span className="text-[10px] text-slate-400 block">PRIOR STABLE</span>
                  <span className="font-bold text-slate-900 block mt-0.5">
                    {bentoPlatform === 'ios' ? 'main.jsbundle (v1.2.0)' : 'index.android.bundle (v1.2.0)'}
                  </span>
                  <span className="mt-2 inline-block px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px]">
                    Reactivated
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-white border border-rose-200">
                  <span className="text-[10px] text-rose-500 block">ROLLED BACK</span>
                  <span className="font-bold text-slate-900 block mt-0.5">
                    {bentoPlatform === 'ios' ? 'main.jsbundle (v1.2.1)' : 'index.android.bundle (v1.2.1)'}
                  </span>
                  <span className="mt-2 inline-block px-2 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200 text-[10px]">
                    Deactivated
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-white border border-slate-200 opacity-75">
                  <span className="text-[10px] text-slate-400 block">OTHER PLATFORM</span>
                  <span className="font-bold text-slate-900 block mt-0.5">
                    {bentoPlatform === 'ios' ? 'android track' : 'ios track'}
                  </span>
                  <span className="mt-2 inline-block px-2 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200 text-[10px]">
                    Untouched
                  </span>
                </div>
              </div>
            </div>

            {/* Bento 2 (5 cols): Semver & Hermes Parity */}
            <div className="lg:col-span-5 p-6 rounded-2xl bg-slate-50/70 border border-slate-200 flex flex-col justify-between gap-5">
              <div>
                <div className="inline-flex items-center gap-2 text-xs font-bold text-slate-900 mb-3">
                  <div className="w-8 h-8 rounded-lg bg-white border border-slate-200 flex items-center justify-center">
                    <GitBranch className="w-4 h-4 text-emerald-600" />
                  </div>
                  <span>Semver Binary Protection</span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Target exact versions or ranges (<code className="font-mono text-emerald-700">^1.0.0</code>) so incompatible JS or Hermes bytecode never loads on mismatched native binaries.
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-white border border-slate-200 space-y-2 font-mono text-[11px]">
                <div className="flex items-center justify-between text-slate-500">
                  <span>Target Range:</span>
                  <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold">
                    ^1.0.0
                  </span>
                </div>
                <div className="flex items-center justify-between pt-1 border-t border-slate-100">
                  <span className="text-emerald-700">v1.0.0 • v1.4.2</span>
                  <span className="text-emerald-700 font-bold">Matched</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400 line-through">v2.0.0 (New Native SDK)</span>
                  <span className="text-slate-400">Blocked</span>
                </div>
              </div>
            </div>

            {/* Bento 3 (5 cols): Security & Hashed Keys */}
            <div className="lg:col-span-5 p-6 rounded-2xl bg-slate-50/70 border border-slate-200 flex flex-col justify-between gap-5">
              <div>
                <div className="inline-flex items-center gap-2 text-xs font-bold text-slate-900 mb-3">
                  <div className="w-8 h-8 rounded-lg bg-white border border-slate-200 flex items-center justify-center">
                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  </div>
                  <span>Hashed API Keys &amp; Owner Rules</span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  CI/CD keys are shown once at creation and persisted solely as SHA-256 digests, paired with owner-enforced Firestore and Cloud Storage rules.
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-white border border-slate-200 space-y-2 font-mono text-[11px]">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-slate-700">
                    <KeyRound className="w-3.5 h-3.5 text-emerald-600" />
                    ota_live_sec_94a1••••
                  </span>
                  <span className="inline-flex items-center gap-1 text-[10px] text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                    <Lock className="w-2.5 h-2.5" /> SHA-256
                  </span>
                </div>
                <p className="text-[10px] text-slate-400">
                  Every /apps/:appId/* request verifies ownerId === req.userId
                </p>
              </div>
            </div>

            {/* Bento 4 (7 cols): Environments & Package Suffixes */}
            <div className="lg:col-span-7 p-6 rounded-2xl bg-slate-50/70 border border-slate-200 flex flex-col justify-between gap-5">
              <div>
                <div className="inline-flex items-center gap-2 text-xs font-bold text-slate-900 mb-3">
                  <div className="w-8 h-8 rounded-lg bg-white border border-slate-200 flex items-center justify-center">
                    <Layers className="w-4 h-4 text-emerald-600" />
                  </div>
                  <span>Multi-Environment Channels &amp; Key Rotation</span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed max-w-xl">
                  Compute reverse-DNS bundle identifiers per build flavor, inspect `.zip` bundle archives with JSZip before upload, and rotate deployment keys atomically with zero downtime.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 font-mono text-[11px]">
                {DEMO_CHANNELS.map((ch) => (
                  <div
                    key={ch.id}
                    className="p-3 rounded-xl bg-white border border-slate-200 space-y-1"
                  >
                    <span className="font-sans text-xs font-bold text-slate-900 block">
                      {ch.label}
                    </span>
                    <span className="text-[10px] text-emerald-700 block truncate">
                      com.acme.app{ch.suffix}
                    </span>
                    <span className="text-[10px] text-slate-400 block truncate">{ch.key}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Connected 3-Stage Workflow */}
      <section id="architecture" className="scroll-mt-16 py-20 border-b border-slate-200 bg-slate-50/60">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <span className="text-xs font-mono font-bold uppercase tracking-widest text-emerald-700">
              How It Works
            </span>
            <h2 className="mt-2 text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
              From Metro bundle to live device in three steps
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                step: '01',
                icon: <FileArchive className="w-5 h-5 text-emerald-600" />,
                title: 'Bundle & Inspect',
                desc: 'Export your JS or Hermes bundle, inspect .zip entries client-side, and compute its SHA-256 digest before upload.',
              },
              {
                step: '02',
                icon: <UploadCloud className="w-5 h-5 text-cyan-600" />,
                title: 'Presign & Publish',
                desc: 'Upload from the dashboard or request a signed GCS URL in CI/CD, then publish version & rollout metadata.',
              },
              {
                step: '03',
                icon: <Smartphone className="w-5 h-5 text-teal-600" />,
                title: 'Verify & Reload',
                desc: 'Mobile clients verify SHA-256 integrity, extract assets, and load the new bundle via MainApplication.kt or AppDelegate.swift.',
              },
            ].map((item) => (
              <div
                key={item.step}
                className="p-6 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-4"
              >
                <div className="flex items-center justify-between">
                  <div className="w-10 h-10 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-center">
                    {item.icon}
                  </div>
                  <span className="text-xs font-mono font-bold text-slate-400">STEP {item.step}</span>
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">{item.title}</h3>
                  <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Split-Pane REST API Explorer */}
      <section id="rest-api" className="scroll-mt-16 py-20 border-b border-slate-200 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-12">
            <span className="text-xs font-mono font-bold uppercase tracking-widest text-emerald-700">
              REST API &amp; CI/CD
            </span>
            <h2 className="mt-2 text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
              Built for GitHub Actions, Fastlane &amp; Bitrise
            </h2>
            <p className="mt-3 text-sm sm:text-base text-slate-600">
              Automate every release step with clean REST endpoints and copy-ready cURL payloads.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5 space-y-2.5">
              {apiOptions.map((opt) => {
                const selected = activeApi === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setActiveApi(opt.id)}
                    className={`w-full text-left p-4 rounded-2xl border transition-all ${
                      selected
                        ? 'bg-slate-50 border-emerald-500 shadow-sm'
                        : 'bg-white border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-1.5">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold border ${opt.badgeClass}`}
                      >
                        {opt.method}
                      </span>
                      <span className="text-xs font-mono font-semibold text-slate-800 truncate">
                        {opt.path}
                      </span>
                    </div>
                    <p className="text-xs font-bold text-slate-900">{opt.title}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                      {opt.summary}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="lg:col-span-7 space-y-4">
              {activeApi === 'check' && (
                <>
                  <CodeBlock label="cURL • GET /api/v1/updates/check" code={buildUpdateCheckCurl(baseUrl)} />
                  <CodeBlock
                    label="Response • 200 OK"
                    code={UPDATE_CHECK_RESPONSE_SAMPLE}
                    accent="emerald"
                  />
                </>
              )}
              {activeApi === 'presign' && (
                <CodeBlock
                  label="cURL • POST /api/v1/apps/:appId/uploads/presign"
                  code={buildPresignUploadCurl(baseUrl)}
                />
              )}
              {activeApi === 'push' && (
                <CodeBlock
                  label="cURL • POST /api/v1/apps/:appId/releases"
                  code={buildPushReleaseCurl(baseUrl)}
                />
              )}
              {activeApi === 'rollback' && (
                <CodeBlock
                  label="cURL • POST /api/v1/apps/:appId/releases/:releaseId/rollback"
                  code={buildRollbackCurl(baseUrl)}
                />
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="py-16 bg-slate-50 border-b border-slate-200">
        <div className="max-w-4xl mx-auto px-4 text-center space-y-5">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Ready to ship React Native fixes in seconds?
          </h2>
          <p className="text-sm text-slate-600 max-w-xl mx-auto">
            Register your first application, generate environment deployment keys, and test live updates in the browser simulator.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
            <Link
              to={targetCta}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm shadow-sm shadow-emerald-600/20"
            >
              {user ? 'Open Dashboard' : 'Create Free Account'}
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/docs"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-800 font-semibold text-sm"
            >
              Read Integration Docs
            </Link>
          </div>
        </div>
      </section>

      <footer className="py-8 bg-white text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2 font-bold text-slate-900">
            <Zap className="w-4 h-4 text-emerald-600 fill-emerald-600" />
            <span>AirOTA</span>
            <span className="text-slate-400 font-normal">• React Native OTA Server</span>
          </div>
          <div className="flex items-center gap-5 font-medium">
            <Link to="/docs" className="hover:text-slate-900">
              Docs
            </Link>
            <Link to="/api-docs" className="hover:text-slate-900">
              REST API
            </Link>
            <Link to="/sdk-docs" className="hover:text-slate-900">
              SDK Guide
            </Link>
            <Link to="/login" className="hover:text-slate-900">
              Sign In
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
};

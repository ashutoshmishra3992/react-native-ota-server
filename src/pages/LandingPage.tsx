import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { matchesAppVersion } from '@shared/versioning';
import {
  ArrowRight,
  Check,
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
import { EASE_EXPO, SPRING_SNAPPY } from '../components/motion/MotionPrimitives';

type ApiEndpointId = 'check' | 'presign' | 'push' | 'rollback';

const DEMO_CHANNELS = [
  {
    id: 'development',
    label: 'Dev',
    fullName: 'Development',
    suffix: '.development',
    key: 'dep_dev_7a91c4e0',
    targetSemver: '^1.0.0',
    bundleName: 'index.android.bundle',
  },
  {
    id: 'staging',
    label: 'Stage',
    fullName: 'Staging',
    suffix: '.staging',
    key: 'dep_stage_3b80f219',
    targetSemver: '^1.2.0',
    bundleName: 'bundle.zip',
  },
  {
    id: 'production',
    label: 'Prod',
    fullName: 'Production',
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

  const [heroChannelId, setHeroChannelId] = useState<'development' | 'staging' | 'production'>(
    'production'
  );
  const [heroBinaryVersion, setHeroBinaryVersion] = useState<'1.0.0' | '1.2.0' | '2.0.0'>('1.2.0');
  const [heroRollout, setHeroRollout] = useState<number>(25);
  const [copiedCli, setCopiedCli] = useState(false);

  const [bentoPlatform, setBentoPlatform] = useState<'android' | 'ios'>('ios');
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

    return { isAvailable, reason };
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
  }[] = [
    {
      id: 'check',
      method: 'GET',
      path: '/api/v1/updates/check',
      title: 'Check for OTA Update',
      summary: 'O(1) deployment key lookup, semver range check, and rollout cohort evaluation.',
    },
    {
      id: 'presign',
      method: 'POST',
      path: '/api/v1/apps/:appId/uploads/presign',
      title: 'Generate Signed Upload URL',
      summary: 'Issue a short-lived GCS v4 PUT URL for direct CI/CD bundle uploads.',
    },
    {
      id: 'push',
      method: 'POST',
      path: '/api/v1/apps/:appId/releases',
      title: 'Publish Release Metadata',
      summary: 'Register bundle hash, target semver, mandatory flag, and rollout percentage.',
    },
    {
      id: 'rollback',
      method: 'POST',
      path: '/api/v1/apps/:appId/releases/:id/rollback',
      title: 'Atomic Platform Rollback',
      summary: 'Roll back a faulty update and reactivate the prior release for that platform.',
    },
  ];

  return (
    <div className="min-h-screen bg-white text-zinc-950 flex flex-col selection:bg-emerald-500 selection:text-white">
      <Navbar />

      {/* Minimalist Split Hero */}
      <section className="relative overflow-hidden border-b border-zinc-200/80">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(#e4e4e7_1px,transparent_1px)] [background-size:24px_24px] opacity-60 [mask-image:radial-gradient(ellipse_75%_65%_at_50%_0%,#000_55%,transparent_100%)]"
        />

        <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-12 pb-16 sm:pt-20 sm:pb-24 relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease: EASE_EXPO }}
              className="lg:col-span-6 space-y-6"
            >
              <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-zinc-100 border border-zinc-200/80 text-zinc-700 text-[11px] font-medium">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                <span>React Native 0.76+ • Hermes &amp; New Architecture</span>
              </div>

              <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-zinc-950 leading-[1.08]">
                Deploy React Native updates in{' '}
                <span className="text-emerald-600">seconds</span>, not store cycles.
              </h1>

              <p className="text-sm sm:text-base text-zinc-600 leading-relaxed max-w-lg">
                Push JS bundles, Hermes bytecode, and assets directly to user devices. Built on Firebase with O(1) key lookup, SHA-256 verification, and platform-safe rollbacks.
              </p>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                <Link
                  to={targetCta}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white font-medium text-sm transition-colors"
                >
                  {user ? 'Open Dashboard' : 'Start Deploying Free'}
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/docs"
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-white hover:bg-zinc-50 border border-zinc-200 text-zinc-800 font-medium text-sm transition-colors"
                >
                  <Terminal className="w-4 h-4 text-zinc-500" />
                  SDK &amp; REST API Docs
                </Link>
              </div>

              <div className="pt-1">
                <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200/90 font-mono text-[11px] text-zinc-600 max-w-lg">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-emerald-600 font-semibold select-none">$</span>
                    <span className="truncate">{cliSnippet}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopyCli()}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-white border border-zinc-200 text-zinc-700 hover:text-zinc-950 text-[11px] font-sans font-medium shrink-0 transition-colors"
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
            </motion.div>

            {/* Interactive OTA Decision Playground */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.08, ease: EASE_EXPO }}
              className="lg:col-span-6"
            >
              <div className="rounded-2xl border border-zinc-200 bg-white shadow-sm overflow-hidden">
                <div className="px-4 py-2.5 bg-zinc-50/80 border-b border-zinc-200/80 flex items-center justify-between">
                  <span className="text-[11px] font-mono font-medium text-zinc-600">
                    Live OTA Decision Engine
                  </span>
                  <span className="inline-flex items-center gap-1 text-[10px] font-mono text-emerald-700 bg-emerald-50 border border-emerald-200/80 px-2 py-0.5 rounded-full">
                    <Radio className="w-2.5 h-2.5" /> Interactive
                  </span>
                </div>

                <div className="p-4 sm:p-5 space-y-4 border-b border-zinc-200/80">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <span className="block text-[10px] font-medium uppercase tracking-wider text-zinc-400 mb-1.5">
                        Channel
                      </span>
                      <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-zinc-100">
                        {DEMO_CHANNELS.map((ch) => {
                          const active = heroChannelId === ch.id;
                          return (
                            <button
                              key={ch.id}
                              type="button"
                              onClick={() => setHeroChannelId(ch.id)}
                              className={`relative py-1.5 px-2 rounded-md text-[11px] font-medium transition-colors z-10 ${
                                active ? 'text-zinc-950' : 'text-zinc-500 hover:text-zinc-800'
                              }`}
                            >
                              {active && (
                                <motion.span
                                  layoutId="hero-channel-pill"
                                  transition={SPRING_SNAPPY}
                                  className="absolute inset-0 rounded-md bg-white shadow-sm -z-10"
                                />
                              )}
                              {ch.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <span className="block text-[10px] font-medium uppercase tracking-wider text-zinc-400 mb-1.5">
                        Binary Version
                      </span>
                      <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-zinc-100">
                        {(['1.0.0', '1.2.0', '2.0.0'] as const).map((ver) => {
                          const active = heroBinaryVersion === ver;
                          return (
                            <button
                              key={ver}
                              type="button"
                              onClick={() => setHeroBinaryVersion(ver)}
                              className={`relative py-1.5 px-2 rounded-md text-[11px] font-mono font-medium transition-colors z-10 ${
                                active ? 'text-emerald-700' : 'text-zinc-500 hover:text-zinc-800'
                              }`}
                            >
                              {active && (
                                <motion.span
                                  layoutId="hero-version-pill"
                                  transition={SPRING_SNAPPY}
                                  className="absolute inset-0 rounded-md bg-white shadow-sm -z-10"
                                />
                              )}
                              v{ver}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[10px] font-medium uppercase tracking-wider text-zinc-400">
                        Rollout Threshold (Device #{DEVICE_BUCKET})
                      </span>
                      <span className="text-xs font-mono font-semibold text-zinc-900 tabular-nums">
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

                <div className="p-4 sm:p-5 bg-zinc-950 text-zinc-200 font-mono text-[11px] space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-zinc-400 truncate">
                      GET /api/v1/updates/check?key={activeChannel.key}&amp;appVersion=
                      {heroBinaryVersion}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded font-semibold shrink-0 text-[10px] ${
                        heroEvaluation.isAvailable
                          ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                          : 'bg-zinc-800 text-zinc-300 border border-zinc-700'
                      }`}
                    >
                      {heroEvaluation.isAvailable ? 'UPDATE READY' : 'NO UPDATE'}
                    </span>
                  </div>

                  <AnimatePresence mode="wait">
                    <motion.pre
                      key={`${heroChannelId}-${heroBinaryVersion}-${heroEvaluation.isAvailable}`}
                      initial={{ opacity: 0.4 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0.4 }}
                      transition={{ duration: 0.14 }}
                      className="leading-relaxed overflow-x-auto text-emerald-400"
                    >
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
                    </motion.pre>
                  </AnimatePresence>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Quiet Spec Strip */}
      <section className="border-b border-zinc-200/80 bg-[#FAFAFA]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 grid grid-cols-2 lg:grid-cols-4 gap-5">
          {[
            { label: 'O(1) Key Resolution', desc: 'Indexed deployment_keys table' },
            { label: 'SHA-256 Verified', desc: 'Hashed bundles & API keys' },
            { label: 'Semver Protected', desc: 'Prevents Hermes ABI mismatch' },
            { label: 'Tenant Isolated', desc: 'Owner-scoped rules & endpoints' },
          ].map((item) => (
            <div key={item.label} className="space-y-0.5">
              <p className="text-xs font-semibold text-zinc-900">{item.label}</p>
              <p className="text-[11px] text-zinc-500">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Minimalist Bento Grid */}
      <section id="features" className="scroll-mt-14 py-16 sm:py-20 border-b border-zinc-200/80 bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="max-w-xl mb-10">
            <p className="text-[11px] font-mono font-semibold uppercase tracking-widest text-emerald-600">
              Platform Design
            </p>
            <h2 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-zinc-950">
              Engineered for zero-surprise releases
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <motion.div
              whileHover={{ y: -2 }}
              transition={SPRING_SNAPPY}
              className="lg:col-span-7 p-5 sm:p-6 rounded-2xl bg-[#FAFAFA] border border-zinc-200/90 flex flex-col justify-between gap-5"
            >
              <div>
                <div className="flex items-center justify-between gap-3 mb-2.5">
                  <div className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-950">
                    <RotateCcw className="w-4 h-4 text-emerald-600" />
                    <span>Platform-Isolated Rollbacks</span>
                  </div>
                  <div className="inline-flex rounded-lg bg-zinc-200/60 p-0.5 text-[11px] font-mono">
                    {(['ios', 'android'] as const).map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setBentoPlatform(p)}
                        className={`px-2 py-0.5 rounded-md uppercase transition-colors ${
                          bentoPlatform === p
                            ? 'bg-white text-zinc-950 shadow-sm font-semibold'
                            : 'text-zinc-500 hover:text-zinc-900'
                        }`}
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                </div>
                <p className="text-xs text-zinc-600 leading-relaxed max-w-lg">
                  Rollbacks reactivate only the prior release matching the same app, channel, and platform—never crossing iOS and Android tracks.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 font-mono text-[11px]">
                <div className="p-3 rounded-xl bg-white border border-zinc-200/90">
                  <span className="text-[10px] text-zinc-400 block">PRIOR</span>
                  <span className="font-semibold text-zinc-900 block mt-0.5 truncate">
                    {bentoPlatform === 'ios' ? 'main.jsbundle' : 'index.android.bundle'}
                  </span>
                  <span className="mt-2 inline-block text-[10px] text-emerald-700 font-medium">
                    ● Reactivated
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-white border border-zinc-200/90">
                  <span className="text-[10px] text-zinc-400 block">TARGET</span>
                  <span className="font-semibold text-zinc-900 block mt-0.5 truncate">
                    {bentoPlatform === 'ios' ? 'v1.2.1-ios' : 'v1.2.1-android'}
                  </span>
                  <span className="mt-2 inline-block text-[10px] text-rose-600 font-medium">
                    ● Rolled Back
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-white border border-zinc-200/90 opacity-75">
                  <span className="text-[10px] text-zinc-400 block">SIBLING OS</span>
                  <span className="font-semibold text-zinc-900 block mt-0.5">
                    {bentoPlatform === 'ios' ? 'android' : 'ios'}
                  </span>
                  <span className="mt-2 inline-block text-[10px] text-zinc-500 font-medium">
                    ○ Untouched
                  </span>
                </div>
              </div>
            </motion.div>

            <motion.div
              whileHover={{ y: -2 }}
              transition={SPRING_SNAPPY}
              className="lg:col-span-5 p-5 sm:p-6 rounded-2xl bg-[#FAFAFA] border border-zinc-200/90 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-950 mb-2">
                  <GitBranch className="w-4 h-4 text-emerald-600" />
                  <span>Semver Binary Gating</span>
                </div>
                <p className="text-xs text-zinc-600 leading-relaxed">
                  Target ranges like <code className="font-mono text-zinc-900">^1.0.0</code> so incompatible JS never loads on newer native binaries.
                </p>
              </div>
              <div className="p-3 rounded-xl bg-white border border-zinc-200/90 font-mono text-[11px] space-y-1.5">
                <div className="flex justify-between text-zinc-500">
                  <span>Range</span>
                  <span className="text-zinc-950 font-semibold">^1.0.0</span>
                </div>
                <div className="flex justify-between text-emerald-700">
                  <span>v1.0.0, v1.4.2</span>
                  <span>Matched</span>
                </div>
                <div className="flex justify-between text-zinc-400">
                  <span className="line-through">v2.0.0</span>
                  <span>Skipped</span>
                </div>
              </div>
            </motion.div>

            <motion.div
              whileHover={{ y: -2 }}
              transition={SPRING_SNAPPY}
              className="lg:col-span-5 p-5 sm:p-6 rounded-2xl bg-[#FAFAFA] border border-zinc-200/90 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-950 mb-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  <span>Hashed Keys &amp; Owner Rules</span>
                </div>
                <p className="text-xs text-zinc-600 leading-relaxed">
                  CI/CD tokens are displayed once at creation and stored solely as SHA-256 digests behind owner-scoped Firestore &amp; Storage rules.
                </p>
              </div>
              <div className="p-3 rounded-xl bg-white border border-zinc-200/90 font-mono text-[11px] flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-zinc-700 truncate">
                  <KeyRound className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  ota_live_sec_94a1••••
                </span>
                <span className="inline-flex items-center gap-1 text-[10px] text-zinc-500">
                  <Lock className="w-3 h-3" /> SHA-256
                </span>
              </div>
            </motion.div>

            <motion.div
              whileHover={{ y: -2 }}
              transition={SPRING_SNAPPY}
              className="lg:col-span-7 p-5 sm:p-6 rounded-2xl bg-[#FAFAFA] border border-zinc-200/90 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-950 mb-2">
                  <Layers className="w-4 h-4 text-emerald-600" />
                  <span>Multi-Environment Channels</span>
                </div>
                <p className="text-xs text-zinc-600 leading-relaxed max-w-lg">
                  Automatic lowercase reverse-DNS bundle suffixes, JSZip archive inspection, and zero-downtime key rotation.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 font-mono text-[11px]">
                {DEMO_CHANNELS.map((ch) => (
                  <div
                    key={ch.id}
                    className="p-3 rounded-xl bg-white border border-zinc-200/90 space-y-0.5"
                  >
                    <span className="font-sans text-xs font-semibold text-zinc-900 block">
                      {ch.fullName}
                    </span>
                    <span className="text-[10px] text-emerald-700 block truncate">
                      com.acme.app{ch.suffix}
                    </span>
                    <span className="text-[10px] text-zinc-400 block truncate">{ch.key}</span>
                  </div>
                ))}
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* 3-Step Workflow */}
      <section id="architecture" className="scroll-mt-14 py-16 sm:py-20 border-b border-zinc-200/80 bg-[#FAFAFA]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="max-w-xl mb-10">
            <p className="text-[11px] font-mono font-semibold uppercase tracking-widest text-emerald-600">
              How It Works
            </p>
            <h2 className="mt-2 text-2xl sm:text-3xl font-bold text-zinc-950 tracking-tight">
              From Metro bundle to live device
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              {
                step: '01',
                icon: <FileArchive className="w-4 h-4 text-emerald-600" />,
                title: 'Bundle & Inspect',
                desc: 'Export JS or Hermes .hbc bundles, verify ZIP contents with JSZip, and compute SHA-256 digests.',
              },
              {
                step: '02',
                icon: <UploadCloud className="w-4 h-4 text-emerald-600" />,
                title: 'Presign & Publish',
                desc: 'Upload via console or signed GCS URL from CI/CD, then publish version and rollout rules.',
              },
              {
                step: '03',
                icon: <Smartphone className="w-4 h-4 text-emerald-600" />,
                title: 'Verify & Reload',
                desc: 'Mobile clients verify SHA-256 integrity, extract assets, and swap bundles via ReactHost / AppDelegate.',
              },
            ].map((item) => (
              <div
                key={item.step}
                className="p-5 rounded-2xl bg-white border border-zinc-200/90 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div className="w-8 h-8 rounded-lg bg-zinc-50 border border-zinc-200/80 flex items-center justify-center">
                    {item.icon}
                  </div>
                  <span className="text-[11px] font-mono text-zinc-400">{item.step}</span>
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-zinc-950">{item.title}</h3>
                  <p className="text-xs text-zinc-600 mt-1 leading-relaxed">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Split-Pane REST API Explorer */}
      <section id="rest-api" className="scroll-mt-14 py-16 sm:py-20 border-b border-zinc-200/80 bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="max-w-xl mb-10">
            <p className="text-[11px] font-mono font-semibold uppercase tracking-widest text-emerald-600">
              REST API &amp; CI/CD
            </p>
            <h2 className="mt-2 text-2xl sm:text-3xl font-bold text-zinc-950 tracking-tight">
              Built for GitHub Actions &amp; Fastlane
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-5 space-y-2">
              {apiOptions.map((opt) => {
                const selected = activeApi === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setActiveApi(opt.id)}
                    className={`w-full text-left p-3.5 rounded-xl border transition-all ${
                      selected
                        ? 'bg-zinc-50 border-zinc-900'
                        : 'bg-white border-zinc-200/90 hover:border-zinc-300'
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold bg-zinc-100 text-zinc-700 border border-zinc-200">
                        {opt.method}
                      </span>
                      <span className="text-xs font-mono font-medium text-zinc-800 truncate">
                        {opt.path}
                      </span>
                    </div>
                    <p className="text-xs font-semibold text-zinc-950">{opt.title}</p>
                    <p className="text-[11px] text-zinc-500 mt-0.5 leading-relaxed">
                      {opt.summary}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="lg:col-span-7 space-y-3 min-w-0">
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeApi}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.16, ease: EASE_EXPO }}
                  className="space-y-3"
                >
                  {activeApi === 'check' && (
                    <>
                      <CodeBlock
                        label="cURL • GET /api/v1/updates/check"
                        code={buildUpdateCheckCurl(baseUrl)}
                      />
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
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>
      </section>

      {/* Clean Footer CTA */}
      <section className="py-14 bg-[#FAFAFA] border-b border-zinc-200/80">
        <div className="max-w-3xl mx-auto px-4 text-center space-y-4">
          <h2 className="text-xl sm:text-2xl font-bold text-zinc-950 tracking-tight">
            Ready to ship React Native fixes in seconds?
          </h2>
          <p className="text-xs sm:text-sm text-zinc-600 max-w-md mx-auto">
            Register an application, configure environments, and test updates in the browser simulator.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-1">
            <Link
              to={targetCta}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white font-medium text-xs transition-colors"
            >
              {user ? 'Open Dashboard' : 'Create Free Account'}
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <Link
              to="/docs"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-white hover:bg-zinc-50 border border-zinc-200 text-zinc-800 font-medium text-xs transition-colors"
            >
              Read Integration Docs
            </Link>
          </div>
        </div>
      </section>

      <footer className="py-7 bg-white text-xs text-zinc-500">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2 font-semibold text-zinc-900">
            <Zap className="w-3.5 h-3.5 text-emerald-600 fill-emerald-600" />
            <span>AirOTA</span>
            <span className="text-zinc-400 font-normal">• MIT License</span>
          </div>
          <div className="flex items-center gap-5 font-medium">
            <Link to="/docs" className="hover:text-zinc-950 transition-colors">
              Docs
            </Link>
            <Link to="/api-docs" className="hover:text-zinc-950 transition-colors">
              REST API
            </Link>
            <Link to="/sdk-docs" className="hover:text-zinc-950 transition-colors">
              SDK Guide
            </Link>
            <Link to="/login" className="hover:text-zinc-950 transition-colors">
              Sign In
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
};

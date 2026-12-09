import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { TargetPlatform } from '@shared/types';
import { createAppSchema, PACKAGE_NAME_REGEX } from '@shared/schemas';
import { computePackageName, slugifyEnvironmentId } from '@shared/versioning';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Layers,
  Plus,
  Smartphone,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { Modal } from '../components/ui/Modal';
import { createApp } from '../services/appsService';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ui/ToastProvider';
import { EASE_EXPO } from '../components/motion/MotionPrimitives';

interface CreateAppModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: () => void;
}

interface EnvRow {
  name: string;
  suffix: string;
}

const DEFAULT_ENVS: EnvRow[] = [
  { name: 'Development', suffix: '.development' },
  { name: 'Staging', suffix: '.staging' },
  { name: 'Production', suffix: '' },
];

const QUICK_ENV_PRESETS: EnvRow[] = [
  { name: 'Beta', suffix: '.beta' },
  { name: 'QA', suffix: '.qa' },
  { name: 'Internal', suffix: '.internal' },
];

export const CreateAppModal: React.FC<CreateAppModalProps> = ({ isOpen, onClose, onCreated }) => {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [name, setName] = useState('');
  const [basePackageName, setBasePackageName] = useState('');
  const [platforms, setPlatforms] = useState<TargetPlatform[]>(['android', 'ios']);
  const [environments, setEnvironments] = useState<EnvRow[]>(DEFAULT_ENVS);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) setError(null);
  }, [isOpen]);

  const cleanPackage = basePackageName.trim().toLowerCase();
  const packageIsValid = cleanPackage.length > 0 && PACKAGE_NAME_REGEX.test(cleanPackage);

  const suggestedPackage = useMemo(() => {
    const slug = name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '')
      .slice(0, 24);
    return slug ? `com.company.${slug}` : 'com.company.myapp';
  }, [name]);

  const duplicateEnvIds = useMemo(() => {
    const seen = new Set<string>();
    const dupes = new Set<string>();
    for (const env of environments) {
      const id = slugifyEnvironmentId(env.name);
      if (seen.has(id)) dupes.add(id);
      seen.add(id);
    }
    return dupes;
  }, [environments]);

  const togglePlatform = (p: 'android' | 'ios') => {
    setPlatforms((prev) => {
      const normalized = prev.includes('universal') ? (['android', 'ios'] as TargetPlatform[]) : prev;
      if (normalized.includes(p)) {
        if (normalized.length <= 1) return normalized;
        return normalized.filter((x) => x !== p);
      }
      return [...normalized, p];
    });
  };

  const updateEnv = (index: number, field: keyof EnvRow, value: string) => {
    setEnvironments((prev) =>
      prev.map((row, i) =>
        i === index
          ? { ...row, [field]: field === 'suffix' ? value.toLowerCase() : value }
          : row
      )
    );
  };

  const addEnvRow = (preset?: EnvRow) => {
    const row = preset ?? {
      name: `Channel ${environments.length + 1}`,
      suffix: `.env${environments.length + 1}`,
    };
    setEnvironments((prev) => [...prev, row]);
  };

  const removeEnvRow = (index: number) => {
    if (environments.length <= 1) return;
    setEnvironments((prev) => prev.filter((_, i) => i !== index));
  };

  const resetForm = () => {
    setName('');
    setBasePackageName('');
    setPlatforms(['android', 'ios']);
    setEnvironments(DEFAULT_ENVS);
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!user) {
      setError('You must be signed in to create an application.');
      return;
    }

    if (duplicateEnvIds.size > 0) {
      setError('Environment names must be unique.');
      return;
    }

    const parsed = createAppSchema.safeParse({
      name,
      basePackageName,
      platforms,
      environments,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Please check application details.');
      return;
    }

    setSubmitting(true);
    try {
      await createApp(
        {
          name: parsed.data.name,
          basePackageName: parsed.data.basePackageName,
          platforms: parsed.data.platforms,
          environments: parsed.data.environments?.map((env) => ({
            name: env.name,
            suffix: env.suffix,
          })),
        },
        user.uid
      );
      showToast(`Created application "${parsed.data.name}".`, 'success');
      resetForm();
      onCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create application.');
    } finally {
      setSubmitting(false);
    }
  };

  const hasAndroid = platforms.includes('android') || platforms.includes('universal');
  const hasIos = platforms.includes('ios') || platforms.includes('universal');

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Create New Application"
      description="Configure app identity, target OS binaries, and isolated release channels."
      maxWidth="2xl"
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5">
        <AnimatePresence>
          {error && (
            <motion.div
              role="alert"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2 overflow-hidden"
            >
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1.5">
              App Name <span className="text-emerald-600">*</span>
            </label>
            <input
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. ShopSphere Driver"
              className="w-full bg-zinc-50 focus:bg-white border border-zinc-200 rounded-xl px-3.5 py-2 text-sm text-zinc-950 placeholder-zinc-400 focus:outline-none focus:border-zinc-900 transition-colors"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-medium text-zinc-700">
                Base Package Name / Bundle ID <span className="text-emerald-600">*</span>
              </label>
              {!basePackageName && (
                <button
                  type="button"
                  onClick={() => setBasePackageName(suggestedPackage)}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 hover:text-emerald-800"
                >
                  <Sparkles className="w-3 h-3" />
                  Use {suggestedPackage}
                </button>
              )}
            </div>
            <div className="relative">
              <input
                type="text"
                required
                value={basePackageName}
                onChange={(e) => setBasePackageName(e.target.value.toLowerCase())}
                placeholder="e.g. com.example.app"
                className={`w-full bg-zinc-50 focus:bg-white border rounded-xl px-3.5 py-2 pr-9 text-sm font-mono lowercase placeholder-zinc-400 focus:outline-none transition-colors font-medium ${
                  cleanPackage.length === 0
                    ? 'border-zinc-200 text-zinc-950 focus:border-zinc-900'
                    : packageIsValid
                    ? 'border-emerald-400 text-emerald-800 focus:border-emerald-600'
                    : 'border-amber-300 text-amber-900 focus:border-amber-500'
                }`}
              />
              {packageIsValid && (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 absolute right-3 top-1/2 -translate-y-1/2" />
              )}
            </div>
            {cleanPackage.length > 0 && !packageIsValid && (
              <p className="text-[11px] text-amber-700 mt-1">
                Use lowercase reverse-DNS format (e.g. com.company.app).
              </p>
            )}
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs font-medium text-zinc-700">Update Targets</label>
            <span className="text-[11px] font-mono text-zinc-500">
              {hasAndroid && hasIos
                ? 'Unlocks: Universal, Android, iOS'
                : hasAndroid
                ? 'Unlocks: Android Only'
                : 'Unlocks: iOS Only'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {[
              {
                id: 'android' as const,
                label: 'Android',
                sub: 'index.android.bundle',
                selected: hasAndroid,
              },
              {
                id: 'ios' as const,
                label: 'iOS',
                sub: 'main.jsbundle',
                selected: hasIos,
              },
            ].map((target) => (
              <button
                type="button"
                key={target.id}
                onClick={() => togglePlatform(target.id)}
                aria-pressed={target.selected}
                className={`p-3 rounded-xl border text-left flex items-center justify-between gap-3 transition-colors ${
                  target.selected
                    ? 'bg-zinc-50 border-zinc-900 text-zinc-950'
                    : 'bg-white border-zinc-200 text-zinc-500 hover:bg-zinc-50'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Smartphone
                    className={`w-4 h-4 shrink-0 ${
                      target.selected ? 'text-emerald-600' : 'text-zinc-400'
                    }`}
                  />
                  <div className="min-w-0">
                    <span className="text-xs font-semibold block">{target.label}</span>
                    <span className="text-[10px] text-zinc-400 font-mono block truncate">
                      {target.sub}
                    </span>
                  </div>
                </div>
                <div
                  className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 border ${
                    target.selected
                      ? 'bg-zinc-950 border-zinc-950 text-white'
                      : 'bg-white border-zinc-300 text-transparent'
                  }`}
                >
                  <Check className="w-2.5 h-2.5 stroke-[3]" />
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs font-medium text-zinc-700">
              Environments &amp; Package Suffixes
            </label>

            <div className="flex items-center gap-1.5 flex-wrap">
              {QUICK_ENV_PRESETS.filter(
                (preset) =>
                  !environments.some(
                    (e) => slugifyEnvironmentId(e.name) === slugifyEnvironmentId(preset.name)
                  )
              ).map((preset) => (
                <button
                  key={preset.name}
                  type="button"
                  onClick={() => addEnvRow(preset)}
                  className="px-2 py-1 rounded-lg bg-zinc-100 hover:bg-zinc-200/80 text-[11px] font-medium text-zinc-700 transition-colors"
                >
                  + {preset.name}
                </button>
              ))}
              <button
                type="button"
                onClick={() => addEnvRow()}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-zinc-50 text-zinc-800 border border-zinc-200 text-[11px] font-medium transition-colors"
              >
                <Plus className="w-3 h-3" />
                Custom
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-zinc-200/90 overflow-hidden bg-white">
            <div className="hidden sm:grid sm:grid-cols-12 gap-2 px-3 py-2 bg-zinc-50 border-b border-zinc-200/80 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
              <div className="col-span-4">Channel</div>
              <div className="col-span-3">Suffix</div>
              <div className="col-span-4">Computed Package ID</div>
              <div className="col-span-1 text-right">Del</div>
            </div>

            <div className="divide-y divide-zinc-100">
              <AnimatePresence initial={false}>
                {environments.map((env, index) => {
                  const envSlug = slugifyEnvironmentId(env.name);
                  const isDupe = duplicateEnvIds.has(envSlug);
                  const computedName = computePackageName(
                    cleanPackage || 'com.example.app',
                    env.suffix
                  );

                  return (
                    <motion.div
                      key={`${index}-${environments.length}`}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ duration: 0.16, ease: EASE_EXPO }}
                      className="grid grid-cols-12 gap-2 px-3 py-2.5 items-center"
                    >
                      <div className="col-span-6 sm:col-span-4">
                        <input
                          type="text"
                          required
                          aria-label={`Environment ${index + 1} name`}
                          value={env.name}
                          onChange={(e) => updateEnv(index, 'name', e.target.value)}
                          placeholder="Channel"
                          className={`w-full bg-zinc-50 focus:bg-white border rounded-lg px-2.5 py-1.5 text-xs text-zinc-950 focus:outline-none focus:border-zinc-900 ${
                            isDupe ? 'border-rose-300 bg-rose-50/40' : 'border-zinc-200'
                          }`}
                        />
                      </div>

                      <div className="col-span-5 sm:col-span-3">
                        <input
                          type="text"
                          aria-label={`Environment ${index + 1} suffix`}
                          value={env.suffix}
                          onChange={(e) => updateEnv(index, 'suffix', e.target.value)}
                          placeholder="(none)"
                          className="w-full bg-zinc-50 focus:bg-white border border-zinc-200 rounded-lg px-2.5 py-1.5 text-xs font-mono lowercase text-emerald-700 focus:outline-none focus:border-zinc-900"
                        />
                      </div>

                      <div className="col-span-11 sm:col-span-4 min-w-0">
                        <span
                          className="block font-mono text-[11px] lowercase text-zinc-500 truncate px-1"
                          title={computedName}
                        >
                          {computedName}
                        </span>
                      </div>

                      <div className="col-span-1 flex justify-end">
                        <button
                          type="button"
                          disabled={environments.length <= 1}
                          onClick={() => removeEnvRow(index)}
                          className="p-1.5 text-zinc-400 hover:text-rose-600 rounded-lg transition-colors disabled:opacity-30 disabled:pointer-events-none"
                          title="Remove Environment"
                          aria-label={`Remove ${env.name || 'environment'}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </div>
          </div>
        </div>

        <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-zinc-100">
          <div className="flex items-center gap-2 text-[11px] text-zinc-500">
            <Layers className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span>
              Provisions <strong className="text-zinc-900">{environments.length}</strong>{' '}
              channel{environments.length === 1 ? '' : 's'} &amp;{' '}
              <strong className="text-zinc-900">{environments.length}</strong> deployment key
              {environments.length === 1 ? '' : 's'}
            </span>
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                resetForm();
                onClose();
              }}
              className="px-4 py-2 rounded-xl text-xs font-medium text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || !name.trim() || !packageIsValid || duplicateEnvIds.size > 0}
              className="px-4 py-2 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white font-medium text-xs transition-colors disabled:opacity-40"
            >
              {submitting ? 'Registering...' : 'Create Application'}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
};

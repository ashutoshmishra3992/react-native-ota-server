import React, { useState } from 'react';
import type { TargetPlatform } from '@shared/types';
import { createAppSchema } from '@shared/schemas';
import { computePackageName } from '@shared/versioning';
import { AlertCircle, Check, Plus, Smartphone, Trash2 } from 'lucide-react';
import { Modal } from '../components/ui/Modal';
import { createApp } from '../services/appsService';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ui/ToastProvider';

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

export const CreateAppModal: React.FC<CreateAppModalProps> = ({ isOpen, onClose, onCreated }) => {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [name, setName] = useState('');
  const [basePackageName, setBasePackageName] = useState('com.example.app');
  const [platforms, setPlatforms] = useState<TargetPlatform[]>(['android', 'ios']);
  const [environments, setEnvironments] = useState<EnvRow[]>(DEFAULT_ENVS);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const togglePlatform = (p: TargetPlatform) => {
    if (p === 'universal') {
      setPlatforms(['universal']);
      return;
    }
    const withoutUniversal = platforms.filter((x) => x !== 'universal');
    if (withoutUniversal.includes(p)) {
      if (withoutUniversal.length > 1) {
        setPlatforms(withoutUniversal.filter((x) => x !== p));
      }
    } else {
      setPlatforms([...withoutUniversal, p]);
    }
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

  const addEnvRow = () => {
    setEnvironments((prev) => [...prev, { name: 'Internal', suffix: '.internal' }]);
  };

  const removeEnvRow = (index: number) => {
    if (environments.length <= 1) return;
    setEnvironments((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!user) {
      setError('You must be signed in to create an application.');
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
      setName('');
      setBasePackageName('com.example.app');
      setPlatforms(['android', 'ios']);
      setEnvironments(DEFAULT_ENVS);
      onCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create application.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Create New Application"
      description="Register a new React Native application with multi-environment isolation."
      maxWidth="xl"
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-6">
        {error && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              App Name <span className="text-emerald-600">*</span>
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. ShopSphere Driver"
              className="w-full bg-slate-50 hover:bg-white border border-slate-200 rounded-xl px-3.5 py-2 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Base Package Name / Bundle ID <span className="text-emerald-600">*</span>
            </label>
            <input
              type="text"
              required
              value={basePackageName}
              onChange={(e) => setBasePackageName(e.target.value.toLowerCase())}
              placeholder="e.g. com.example.app"
              className="w-full bg-slate-50 hover:bg-white border border-slate-200 rounded-xl px-3.5 py-2 text-sm font-mono lowercase text-emerald-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all font-semibold"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-2">
            Update Targets (Target Platforms)
          </label>
          <div className="grid grid-cols-3 gap-3">
            {[
              { id: 'android' as TargetPlatform, label: 'Android' },
              { id: 'ios' as TargetPlatform, label: 'iOS' },
              { id: 'universal' as TargetPlatform, label: 'Universal' },
            ].map((target) => {
              const selected = platforms.includes(target.id);
              return (
                <button
                  type="button"
                  key={target.id}
                  onClick={() => togglePlatform(target.id)}
                  className={`py-2.5 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 transition-all ${
                    selected
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-800 shadow-sm'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5 text-slate-500" />
                  <span>{target.label}</span>
                  {selected && <Check className="w-3.5 h-3.5 text-emerald-600 ml-auto" />}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Environments & Package Name Suffixes
              </label>
              <p className="text-[11px] text-slate-500">
                Each environment receives an isolated deployment key and computed package name.
              </p>
            </div>
            <button
              type="button"
              onClick={addEnvRow}
              className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Environment
            </button>
          </div>

          <div className="space-y-2.5">
            {environments.map((env, index) => {
              const computedName = computePackageName(
                basePackageName || 'com.example.app',
                env.suffix
              );
              return (
                <div
                  key={index}
                  className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2"
                >
                  <div className="flex items-center gap-2">
                    <div className="w-1/2">
                      <span className="text-[10px] text-slate-500 uppercase font-bold tracking-wider block mb-1">
                        Env Name
                      </span>
                      <input
                        type="text"
                        value={env.name}
                        onChange={(e) => updateEnv(index, 'name', e.target.value)}
                        placeholder="e.g. Staging"
                        className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-emerald-500"
                      />
                    </div>

                    <div className="w-1/2">
                      <span className="text-[10px] text-slate-500 uppercase font-bold tracking-wider block mb-1">
                        Package Suffix
                      </span>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={env.suffix}
                          onChange={(e) => updateEnv(index, 'suffix', e.target.value)}
                          placeholder="e.g. .staging or empty"
                          className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-mono lowercase font-semibold text-emerald-800 focus:outline-none focus:border-emerald-500"
                        />
                        {environments.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeEnvRow(index)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg transition-colors shrink-0"
                            title="Remove Environment"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="pt-1 flex items-center gap-1.5 text-[11px] font-mono lowercase text-slate-600 bg-white px-2.5 py-1 rounded-lg border border-slate-200/70">
                    <span className="text-slate-400 font-sans text-[10px]">Computed Package:</span>
                    <span className="text-emerald-700 font-semibold">{computedName}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:text-slate-900 transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs tracking-wide transition-all shadow-md shadow-emerald-600/20 disabled:opacity-50"
          >
            {submitting ? 'Registering App...' : 'Create Application'}
          </button>
        </div>
      </form>
    </Modal>
  );
};

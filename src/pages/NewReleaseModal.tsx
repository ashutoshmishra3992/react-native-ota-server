import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { AppModel, TargetPlatform } from '@shared/types';
import {
  getAllowedReleasePlatforms,
  isValidSemverRange,
  matchesAppVersion,
} from '@shared/versioning';
import { createReleaseSchema } from '@shared/schemas';
import { AlertCircle, CheckCircle2, FileCode, UploadCloud } from 'lucide-react';
import { Modal } from '../components/ui/Modal';
import { createRelease } from '../services/releasesService';
import { computeFileHash } from '../utils/hash';
import { inspectBundleFile, type BundleInspectionResult } from '../utils/bundleInspector';
import { formatBytes } from '../utils/formatters';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ui/ToastProvider';

interface NewReleaseModalProps {
  isOpen: boolean;
  onClose: () => void;
  apps: AppModel[];
  preSelectedAppId?: string;
  onCreated: () => void;
}

const PLATFORM_LABELS: Record<TargetPlatform, string> = {
  universal: 'Universal (Android & iOS)',
  android: 'Android Only',
  ios: 'iOS Only',
};

const ROLLOUT_PRESETS = [1, 10, 25, 50, 100];

export const NewReleaseModal: React.FC<NewReleaseModalProps> = ({
  isOpen,
  onClose,
  apps,
  preSelectedAppId,
  onCreated,
}) => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [appId, setAppId] = useState<string>(preSelectedAppId || apps[0]?.id || '');
  const selectedApp = apps.find((a) => a.id === appId) || apps[0];

  const [environmentId, setEnvironmentId] = useState<string>(
    selectedApp?.environments[0]?.id || 'development'
  );

  const availablePlatforms = useMemo(() => {
    const allowed = selectedApp
      ? getAllowedReleasePlatforms(selectedApp.platforms)
      : (['universal', 'android', 'ios'] as TargetPlatform[]);
    return allowed.map((id) => ({ id, label: PLATFORM_LABELS[id] }));
  }, [selectedApp]);

  const [platform, setPlatform] = useState<TargetPlatform>(
    availablePlatforms[0]?.id || 'universal'
  );

  useEffect(() => {
    if (preSelectedAppId) {
      setAppId(preSelectedAppId);
      const pre = apps.find((a) => a.id === preSelectedAppId);
      if (pre?.environments[0]) {
        setEnvironmentId(pre.environments[0].id);
      }
    }
  }, [preSelectedAppId, apps]);

  useEffect(() => {
    if (!appId && apps[0]) {
      setAppId(apps[0].id);
      if (apps[0].environments[0]) {
        setEnvironmentId(apps[0].environments[0].id);
      }
    }
  }, [apps, appId]);

  useEffect(() => {
    const first = availablePlatforms[0];
    if (first && !availablePlatforms.some((p) => p.id === platform)) {
      setPlatform(first.id);
    }
  }, [availablePlatforms, platform]);

  const [targetAppVersion, setTargetAppVersion] = useState('1.0.0');
  const [isMandatory, setIsMandatory] = useState(false);
  const [rolloutPercentage, setRolloutPercentage] = useState<number>(100);
  const [releaseNotes, setReleaseNotes] = useState('');

  const [file, setFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [computedHash, setComputedHash] = useState<string>('');
  const [inspection, setInspection] = useState<BundleInspectionResult | null>(null);
  const [calculatingHash, setCalculatingHash] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const semverValid = useMemo(() => isValidSemverRange(targetAppVersion), [targetAppVersion]);
  const semverPreview = useMemo(() => {
    if (!semverValid) return [];
    return ['1.0.0', '1.0.5', '1.2.0', '2.0.0'].map((v) => ({
      version: v,
      matches: matchesAppVersion(v, targetAppVersion),
    }));
  }, [semverValid, targetAppVersion]);

  const handleAppChange = (newAppId: string) => {
    setAppId(newAppId);
    const app = apps.find((a) => a.id === newAppId);
    if (app) {
      if (app.environments[0]) {
        setEnvironmentId(app.environments[0].id);
      }
      const nextPlatforms = getAllowedReleasePlatforms(app.platforms);
      if (nextPlatforms[0]) {
        setPlatform(nextPlatforms[0]);
      }
    }
  };

  const handleFileSelect = async (selectedFile: File) => {
    setFile(selectedFile);
    setCalculatingHash(true);
    setError(null);
    try {
      const [hash, zipReport] = await Promise.all([
        computeFileHash(selectedFile),
        inspectBundleFile(selectedFile),
      ]);
      setComputedHash(hash);
      setInspection(zipReport);
    } catch (err) {
      setError(
        `Failed to process bundle file: ${err instanceof Error ? err.message : 'Unknown error'}`
      );
    } finally {
      setCalculatingHash(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) {
      void handleFileSelect(dropped);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!user) {
      setError('You must be signed in to deploy releases.');
      return;
    }
    if (!file) {
      setError('Please select or drop a React Native bundle file (.bundle, .hbc, or .zip).');
      return;
    }
    if (calculatingHash || !computedHash) {
      setError('Please wait for SHA-256 checksum computation to finish.');
      return;
    }

    const validation = createReleaseSchema.safeParse({
      environmentId,
      platform,
      targetAppVersion,
      isMandatory,
      rolloutPercentage,
      releaseNotes,
      bundleUrl: 'https://storage.googleapis.com/placeholder/bundle',
      bundleHash: computedHash,
      bundleSize: file.size,
      bundleFileName: file.name,
    });

    if (!validation.success) {
      setError(validation.error.issues[0]?.message || 'Invalid release fields.');
      return;
    }

    setSubmitting(true);
    setUploadProgress(5);
    try {
      await createRelease(
        {
          appId,
          environmentId,
          platform,
          targetAppVersion: validation.data.targetAppVersion,
          releaseNotes: validation.data.releaseNotes,
          isMandatory,
          rolloutPercentage,
          file,
        },
        user.uid,
        (progress) => setUploadProgress(progress)
      );

      showToast(`Deployed ${file.name} (${validation.data.targetAppVersion})`, 'success');
      setFile(null);
      setComputedHash('');
      setInspection(null);
      setReleaseNotes('');
      onCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to publish OTA release.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Push React Native OTA Release"
      description="Deploy a JavaScript / Hermes bundle or assets archive."
      maxWidth="xl"
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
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

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1">
              Target Application
            </label>
            <select
              name="appId"
              value={appId}
              onChange={(e) => handleAppChange(e.target.value)}
              className="w-full bg-zinc-50 focus:bg-white border border-zinc-200 rounded-xl px-3 py-2 text-xs sm:text-sm text-zinc-950 focus:outline-none focus:border-zinc-900 cursor-pointer"
            >
              {apps.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({a.basePackageName.toLowerCase()})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1">Environment</label>
            <select
              name="environmentId"
              value={environmentId}
              onChange={(e) => setEnvironmentId(e.target.value)}
              className="w-full bg-zinc-50 focus:bg-white border border-zinc-200 rounded-xl px-3 py-2 text-xs sm:text-sm text-zinc-950 focus:outline-none focus:border-zinc-900 capitalize cursor-pointer"
            >
              {selectedApp?.environments.map((env) => (
                <option key={env.id} value={env.id}>
                  {env.name} ({env.computedPackageName.toLowerCase()})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-medium text-zinc-700">Target Platform</label>
              <span className="text-[10px] text-zinc-400 font-mono">
                {selectedApp?.platforms.join(', ')}
              </span>
            </div>
            <select
              name="platform"
              value={platform}
              onChange={(e) => setPlatform(e.target.value as TargetPlatform)}
              className="w-full bg-zinc-50 focus:bg-white border border-zinc-200 rounded-xl px-3 py-2 text-xs sm:text-sm text-zinc-950 focus:outline-none focus:border-zinc-900 cursor-pointer"
            >
              {availablePlatforms.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-medium text-zinc-700">Target Binary Version</label>
              <span
                className={`text-[10px] font-mono font-medium ${
                  semverValid ? 'text-emerald-700' : 'text-rose-600'
                }`}
              >
                {semverValid ? 'Valid Semver' : 'Invalid Semver'}
              </span>
            </div>
            <input
              type="text"
              required
              value={targetAppVersion}
              onChange={(e) => setTargetAppVersion(e.target.value)}
              placeholder="e.g. 1.0.0 or ^1.0.0"
              className="w-full bg-zinc-50 focus:bg-white border border-zinc-200 rounded-xl px-3 py-2 text-xs sm:text-sm font-mono font-semibold text-zinc-950 focus:outline-none focus:border-zinc-900"
            />
            {semverPreview.length > 0 && (
              <div className="flex flex-wrap gap-1 mt-1.5">
                {semverPreview.map((item) => (
                  <span
                    key={item.version}
                    className={`text-[10px] font-mono px-1.5 py-0.5 rounded border ${
                      item.matches
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : 'bg-zinc-50 border-zinc-200 text-zinc-400 line-through'
                    }`}
                  >
                    v{item.version}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-zinc-700 mb-1.5">
            Bundle File <span className="text-zinc-400 font-normal">(.bundle, .hbc, or .zip)</span>
          </label>
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`border border-dashed rounded-2xl p-5 text-center cursor-pointer transition-colors ${
              isDragging
                ? 'border-emerald-500 bg-emerald-50/40'
                : file
                ? 'border-emerald-400 bg-emerald-50/15'
                : 'border-zinc-300 hover:border-zinc-500 bg-[#FAFAFA]'
            }`}
          >
            <input
              type="file"
              ref={fileInputRef}
              onChange={(e) => {
                const chosen = e.target.files?.[0];
                if (chosen) void handleFileSelect(chosen);
              }}
              accept=".bundle,.jsbundle,.hbc,.js,.zip"
              className="hidden"
            />

            <UploadCloud className="w-6 h-6 text-zinc-400 mx-auto mb-2" />

            {file ? (
              <div className="space-y-1">
                <p className="text-xs font-semibold text-zinc-950 flex items-center justify-center gap-1.5">
                  <FileCode className="w-4 h-4 text-emerald-600" />
                  {file.name}
                </p>
                <p className="text-[11px] text-zinc-500 font-mono">{formatBytes(file.size)}</p>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setFile(null);
                    setComputedHash('');
                    setInspection(null);
                    if (fileInputRef.current) fileInputRef.current.value = '';
                  }}
                  className="text-[11px] font-medium text-rose-600 hover:underline"
                >
                  Remove File
                </button>
              </div>
            ) : (
              <div>
                <p className="text-xs font-medium text-zinc-700">
                  Click to browse or drag and drop bundle
                </p>
                <p className="text-[11px] text-zinc-400 mt-0.5 font-mono">
                  index.android.bundle • main.jsbundle • .hbc • .zip
                </p>
              </div>
            )}
          </div>

          {(calculatingHash || computedHash) && (
            <div className="mt-2 space-y-1.5">
              <div className="p-2.5 rounded-xl bg-zinc-50 border border-zinc-200 text-[11px] font-mono flex items-center justify-between gap-3">
                <span className="text-zinc-500 font-sans font-medium">SHA-256 Checksum:</span>
                <span className="text-emerald-700 font-semibold truncate">
                  {calculatingHash ? 'Computing...' : computedHash}
                </span>
              </div>

              {inspection?.isZip && (
                <div className="p-2.5 rounded-xl bg-zinc-50 border border-zinc-200 text-[11px] space-y-1">
                  <div className="flex items-center justify-between text-zinc-700">
                    <span className="inline-flex items-center gap-1 font-medium">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      ZIP inspected ({inspection.entryCount} entries)
                    </span>
                    <span className="font-mono text-emerald-700">
                      {inspection.detectedBundleFiles[0] || 'No bundle entry'}
                    </span>
                  </div>
                  {inspection.warnings.map((w) => (
                    <p key={w} className="text-amber-700 font-medium">
                      ⚠ {w}
                    </p>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="p-3.5 rounded-xl bg-[#FAFAFA] border border-zinc-200/80 space-y-3.5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <span className="text-xs font-semibold text-zinc-900 block">Mandatory Update</span>
              <span className="text-[11px] text-zinc-500 block">
                Reload app immediately after download.
              </span>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={isMandatory}
                onChange={(e) => setIsMandatory(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-10 h-5 bg-zinc-200 rounded-full peer peer-checked:after:translate-x-5 after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-zinc-950" />
            </label>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-zinc-900">Staged Rollout</span>
              <span className="text-xs font-mono font-semibold text-zinc-900 tabular-nums">
                {rolloutPercentage}%
              </span>
            </div>
            <input
              type="range"
              min="1"
              max="100"
              step="1"
              value={rolloutPercentage}
              onChange={(e) => setRolloutPercentage(Number(e.target.value))}
              className="w-full accent-emerald-600 cursor-pointer"
            />
            <div className="flex items-center gap-1.5 flex-wrap">
              {ROLLOUT_PRESETS.map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => setRolloutPercentage(pct)}
                  className={`px-2 py-0.5 rounded text-[11px] font-mono border transition-colors ${
                    rolloutPercentage === pct
                      ? 'bg-zinc-950 text-white border-zinc-950'
                      : 'bg-white text-zinc-600 border-zinc-200 hover:bg-zinc-100'
                  }`}
                >
                  {pct}%
                </button>
              ))}
            </div>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-zinc-700 mb-1">Release Notes</label>
          <textarea
            rows={2}
            value={releaseNotes}
            onChange={(e) => setReleaseNotes(e.target.value)}
            placeholder="e.g. Critical bug fix in checkout payment flow."
            className="w-full bg-zinc-50 focus:bg-white border border-zinc-200 rounded-xl px-3 py-2 text-xs text-zinc-950 focus:outline-none focus:border-zinc-900 resize-none"
          />
        </div>

        {submitting && (
          <div className="space-y-1">
            <div className="flex justify-between text-[11px] text-zinc-500 font-mono">
              <span>Uploading &amp; publishing...</span>
              <span>{uploadProgress}%</span>
            </div>
            <div className="w-full h-1 bg-zinc-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-600 rounded-full transition-all duration-200"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-zinc-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-medium text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100 transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting || !semverValid || calculatingHash}
            className="px-4 py-2 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white font-medium text-xs transition-colors disabled:opacity-40"
          >
            {submitting ? 'Publishing...' : 'Deploy Release'}
          </button>
        </div>
      </form>
    </Modal>
  );
};

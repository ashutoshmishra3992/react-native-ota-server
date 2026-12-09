import React, { useCallback, useEffect, useState } from 'react';
import type { UserApiKey } from '@shared/types';
import { Check, Copy, KeyRound, ShieldAlert, Terminal, Trash2 } from 'lucide-react';
import { createApiKey, fetchApiKeys, revokeApiKey } from '../services/apiKeysService';
import { useAuth } from '../context/AuthContext';
import { formatDate } from '../utils/formatters';
import { CodeBlock } from '../components/ui/CodeBlock';
import { Modal } from '../components/ui/Modal';
import { useConfirm } from '../components/ui/ConfirmDialogProvider';
import { useToast } from '../components/ui/ToastProvider';
import {
  buildCreateAppCurl,
  buildPresignUploadCurl,
  buildPushReleaseCurl,
  buildRollbackCurl,
  buildUpdateCheckCurl,
  UPDATE_CHECK_RESPONSE_SAMPLE,
} from '../features/docs/docsContent';

export const RestApiDocsPage: React.FC = () => {
  const { user } = useAuth();
  const { confirmAction } = useConfirm();
  const { showToast } = useToast();

  const [apiKeys, setApiKeys] = useState<UserApiKey[]>([]);
  const [newKeyName, setNewKeyName] = useState('');
  const [generating, setGenerating] = useState(false);
  const [revealedSecret, setRevealedSecret] = useState<{ name: string; secret: string } | null>(
    null
  );
  const [copiedSecret, setCopiedSecret] = useState(false);

  const loadKeys = useCallback(async () => {
    if (!user) return;
    try {
      const list = await fetchApiKeys(user.uid);
      setApiKeys(list);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load API keys.', 'error');
    }
  }, [user, showToast]);

  useEffect(() => {
    void loadKeys();
  }, [loadKeys]);

  const handleCreateKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newKeyName.trim() || !user) return;
    setGenerating(true);
    try {
      const { keyRecord, secretKey } = await createApiKey(newKeyName.trim(), user.uid);
      setNewKeyName('');
      setRevealedSecret({ name: keyRecord.name, secret: secretKey });
      setCopiedSecret(false);
      await loadKeys();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to create API key.', 'error');
    } finally {
      setGenerating(false);
    }
  };

  const handleRevoke = async (key: UserApiKey) => {
    if (!user) return;
    const confirmed = await confirmAction({
      title: `Revoke "${key.name}"?`,
      description:
        'Any CI/CD workflow using this API key will immediately receive 401 Unauthorized.',
      details: `${key.keyPrefix}••••••••`,
      confirmLabel: 'Revoke Key',
      tone: 'danger',
    });
    if (!confirmed) return;

    try {
      await revokeApiKey(key.id, user.uid);
      showToast(`Revoked "${key.name}".`, 'success');
      await loadKeys();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to revoke API key.', 'error');
    }
  };

  const handleCopySecret = async () => {
    if (!revealedSecret) return;
    try {
      await navigator.clipboard.writeText(revealedSecret.secret);
      setCopiedSecret(true);
    } catch {
      showToast('Clipboard access denied.', 'error');
    }
  };

  const baseUrl =
    typeof window !== 'undefined' ? window.location.origin : 'https://airota-server-83921.web.app';
  const sampleKey = revealedSecret?.secret || 'ota_live_sec_your_api_key_here';

  return (
    <div className="space-y-8 animate-fade-in max-w-6xl mx-auto">
      <div>
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 text-xs font-semibold mb-2 border border-emerald-200">
          <Terminal className="w-3.5 h-3.5 text-emerald-600" />
          <span>Automation & CI/CD REST API Suite</span>
        </div>
        <h2 className="text-3xl font-extrabold text-slate-900 tracking-tight">
          REST API & Access Keys
        </h2>
        <p className="text-sm text-slate-600 mt-1">
          Keys are hashed with SHA-256 before storage. Copy your secret token once when generated; it cannot be displayed again.
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h3 className="text-base font-bold text-slate-900 tracking-tight flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-emerald-600" />
              User API Keys (CI/CD Deployment Tokens)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Tenant-scoped keys for presigned uploads, pushing releases, and rollbacks.
            </p>
          </div>

          <form onSubmit={(e) => void handleCreateKey(e)} className="flex items-center gap-2">
            <input
              type="text"
              required
              value={newKeyName}
              onChange={(e) => setNewKeyName(e.target.value)}
              placeholder="e.g. GitHub Actions CI/CD"
              className="bg-slate-50 hover:bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-emerald-500 w-52 transition-all"
            />
            <button
              type="submit"
              disabled={generating}
              className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs transition-all shadow-sm shadow-emerald-600/20 disabled:opacity-50 shrink-0"
            >
              {generating ? 'Generating...' : 'Create Key'}
            </button>
          </form>
        </div>

        {apiKeys.length === 0 ? (
          <div className="text-center py-8 border border-dashed border-slate-200 rounded-xl text-xs text-slate-500">
            No API keys created yet. Generate one above for GitHub Actions, Bitrise, or Fastlane.
          </div>
        ) : (
          <div className="space-y-2.5">
            {apiKeys.map((key) => (
              <div
                key={key.id}
                className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-900">{key.name}</span>
                    {key.status === 'active' ? (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                        Active
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                        Revoked
                      </span>
                    )}
                  </div>
                  <div className="mt-1 flex items-center gap-2 font-mono text-xs text-slate-600">
                    <span className="bg-white border border-slate-200 px-2.5 py-1 rounded-md text-slate-700 font-semibold text-[11px]">
                      {key.keyPrefix}••••••••••••
                    </span>
                    <span className="text-[10px] text-slate-400">SHA-256 stored</span>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-[11px] text-slate-400 hidden sm:inline">
                    Created {formatDate(key.createdAt)}
                  </span>
                  {key.status === 'active' && (
                    <button
                      type="button"
                      onClick={() => void handleRevoke(key)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                      title="Revoke Key"
                      aria-label={`Revoke ${key.name}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="space-y-6">
        <div>
          <h3 className="text-xl font-bold text-slate-900 tracking-tight">
            API Endpoints Reference
          </h3>
          <p className="text-xs text-slate-500 mt-1">
            Mounted under{' '}
            <code className="text-emerald-700 font-mono font-semibold">/api/v1</code>. Pass User
            API Keys via{' '}
            <code className="text-emerald-700 font-mono font-semibold">
              Authorization: Bearer &lt;KEY&gt;
            </code>{' '}
            or <code className="text-emerald-700 font-mono font-semibold">X-API-Key</code>.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2.5">
              <span className="px-2.5 py-1 rounded-md text-xs font-mono font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                GET
              </span>
              <span className="font-mono text-sm font-semibold text-slate-900">
                /api/v1/updates/check
              </span>
            </div>
            <span className="text-xs text-cyan-700 font-medium bg-cyan-50 px-2 py-0.5 rounded-md border border-cyan-200">
              Public Client Endpoint (Uses deploymentKey)
            </span>
          </div>
          <p className="text-xs text-slate-600">
            Called by mobile apps on launch to check for compatible JS/Hermes updates matching their binary semver and staged rollout cohort.
          </p>
          <CodeBlock label="cURL Request" code={buildUpdateCheckCurl(baseUrl)} />
          <CodeBlock
            label="Response Sample (200 OK)"
            code={UPDATE_CHECK_RESPONSE_SAMPLE}
            accent="emerald"
          />
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2.5">
              <span className="px-2.5 py-1 rounded-md text-xs font-mono font-bold bg-cyan-50 text-cyan-800 border border-cyan-200">
                POST
              </span>
              <span className="font-mono text-sm font-semibold text-slate-900">
                /api/v1/apps/:appId/uploads/presign
              </span>
            </div>
            <span className="text-xs text-slate-500 font-medium">Requires User API Key</span>
          </div>
          <p className="text-xs text-slate-600">
            Generates a short-lived v4 GCS signed upload URL so CI/CD runners can upload bundles directly to Cloud Storage before creating the release.
          </p>
          <CodeBlock label="cURL Request" code={buildPresignUploadCurl(baseUrl, sampleKey)} />
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2.5">
              <span className="px-2.5 py-1 rounded-md text-xs font-mono font-bold bg-cyan-50 text-cyan-800 border border-cyan-200">
                POST
              </span>
              <span className="font-mono text-sm font-semibold text-slate-900">
                /api/v1/apps/:appId/releases
              </span>
            </div>
            <span className="text-xs text-slate-500 font-medium">Requires User API Key</span>
          </div>
          <p className="text-xs text-slate-600">
            Publishes a new OTA release record after uploading the bundle file.
          </p>
          <CodeBlock label="cURL Request" code={buildPushReleaseCurl(baseUrl, sampleKey)} />
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2.5">
              <span className="px-2.5 py-1 rounded-md text-xs font-mono font-bold bg-rose-50 text-rose-800 border border-rose-200">
                POST
              </span>
              <span className="font-mono text-sm font-semibold text-slate-900">
                /api/v1/apps/:appId/releases/:releaseId/rollback
              </span>
            </div>
            <span className="text-xs text-slate-500 font-medium">Requires User API Key</span>
          </div>
          <p className="text-xs text-slate-600">
            Atomically rolls back the release and reactivates the prior release for the same environment and platform.
          </p>
          <CodeBlock label="cURL Request" code={buildRollbackCurl(baseUrl, sampleKey)} />
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2.5">
              <span className="px-2.5 py-1 rounded-md text-xs font-mono font-bold bg-cyan-50 text-cyan-800 border border-cyan-200">
                POST
              </span>
              <span className="font-mono text-sm font-semibold text-slate-900">/api/v1/apps</span>
            </div>
            <span className="text-xs text-slate-500 font-medium">Requires User API Key</span>
          </div>
          <p className="text-xs text-slate-600">
            Register a new application with environments and package name suffixes.
          </p>
          <CodeBlock label="cURL Request" code={buildCreateAppCurl(baseUrl, sampleKey)} />
        </div>
      </div>

      <Modal
        isOpen={Boolean(revealedSecret)}
        onClose={() => setRevealedSecret(null)}
        title="Copy Your New API Key"
        description="For security, AirOTA stores only a SHA-256 hash. This secret key will not be shown again."
        maxWidth="md"
      >
        {revealedSecret && (
          <div className="space-y-4">
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
              <span>
                Store <strong>{revealedSecret.name}</strong> in your CI/CD secrets manager now.
              </span>
            </div>

            <div className="p-3 rounded-xl bg-slate-900 text-emerald-400 font-mono text-xs break-all select-all">
              {revealedSecret.secret}
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => void handleCopySecret()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
              >
                {copiedSecret ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedSecret ? 'Copied!' : 'Copy Secret Key'}
              </button>
              <button
                type="button"
                onClick={() => setRevealedSecret(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

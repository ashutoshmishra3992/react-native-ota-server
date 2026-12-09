import React, { useCallback, useEffect, useState } from 'react';
import type { UserApiKey } from '@shared/types';
import { Check, Copy, KeyRound, ShieldAlert, Trash2 } from 'lucide-react';
import { createApiKey, fetchApiKeys, revokeApiKey } from '../services/apiKeysService';
import { useAuth } from '../context/AuthContext';
import { formatDate } from '../utils/formatters';
import { CodeBlock } from '../components/ui/CodeBlock';
import { Modal } from '../components/ui/Modal';
import { useConfirm } from '../components/ui/ConfirmDialogProvider';
import { useToast } from '../components/ui/ToastProvider';
import { PageTransition } from '../components/motion/MotionPrimitives';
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
    <PageTransition className="space-y-6">
      <div>
        <h2 className="text-xl sm:text-2xl font-bold text-zinc-950 tracking-tight">
          REST API &amp; Access Keys
        </h2>
        <p className="text-xs text-zinc-500 mt-1">
          Keys are hashed with SHA-256 before storage. Copy your secret token once when generated.
        </p>
      </div>

      <div className="bg-white border border-zinc-200/90 rounded-2xl p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
          <div>
            <h3 className="text-sm font-semibold text-zinc-950 flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-emerald-600" />
              User API Keys
            </h3>
            <p className="text-xs text-zinc-500 mt-0.5">
              Tenant-scoped CI/CD tokens for presigned uploads, releases, and rollbacks.
            </p>
          </div>

          <form onSubmit={(e) => void handleCreateKey(e)} className="flex items-center gap-2">
            <input
              type="text"
              required
              value={newKeyName}
              onChange={(e) => setNewKeyName(e.target.value)}
              placeholder="e.g. GitHub Actions CI/CD"
              className="bg-zinc-50 focus:bg-white border border-zinc-200 rounded-xl px-3 py-1.5 text-xs text-zinc-950 placeholder-zinc-400 focus:outline-none focus:border-zinc-900 flex-1 sm:w-52 transition-colors"
            />
            <button
              type="submit"
              disabled={generating}
              className="px-3.5 py-1.5 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white font-medium text-xs transition-colors disabled:opacity-50 shrink-0"
            >
              {generating ? 'Creating...' : 'Create Key'}
            </button>
          </form>
        </div>

        {apiKeys.length === 0 ? (
          <div className="text-center py-8 border border-dashed border-zinc-200 rounded-xl text-xs text-zinc-500">
            No API keys created yet. Generate one above for GitHub Actions, Bitrise, or Fastlane.
          </div>
        ) : (
          <div className="divide-y divide-zinc-100 border border-zinc-200/80 rounded-xl overflow-hidden">
            {apiKeys.map((key) => (
              <div
                key={key.id}
                className="p-3.5 bg-white hover:bg-zinc-50/70 flex items-center justify-between gap-3 transition-colors"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-zinc-950 truncate">{key.name}</span>
                    <span
                      className={`text-[10px] font-medium ${
                        key.status === 'active' ? 'text-emerald-700' : 'text-rose-600'
                      }`}
                    >
                      ● {key.status === 'active' ? 'Active' : 'Revoked'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 font-mono text-[11px] text-zinc-600">
                    <span className="bg-zinc-50 border border-zinc-200 px-2 py-0.5 rounded text-zinc-700">
                      {key.keyPrefix}••••••••••••
                    </span>
                    <span className="text-[10px] text-zinc-400">SHA-256 stored</span>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-[11px] text-zinc-400 hidden sm:inline">
                    {formatDate(key.createdAt)}
                  </span>
                  {key.status === 'active' && (
                    <button
                      type="button"
                      onClick={() => void handleRevoke(key)}
                      className="p-1.5 rounded-lg text-zinc-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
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

      <div className="space-y-4">
        <h3 className="text-base font-semibold text-zinc-950 tracking-tight">
          Endpoints Reference
        </h3>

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
            <span className="text-[11px] text-zinc-500">Public (deploymentKey)</span>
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
          <CodeBlock label="cURL" code={buildPresignUploadCurl(baseUrl, sampleKey)} />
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
          <CodeBlock label="cURL" code={buildPushReleaseCurl(baseUrl, sampleKey)} />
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
          <CodeBlock label="cURL" code={buildRollbackCurl(baseUrl, sampleKey)} />
        </div>

        <div className="bg-white border border-zinc-200/90 rounded-2xl p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-zinc-100 text-zinc-700 border border-zinc-200">
                POST
              </span>
              <span className="font-mono text-xs sm:text-sm font-medium text-zinc-900">
                /api/v1/apps
              </span>
            </div>
            <span className="text-[11px] text-zinc-500">User API Key</span>
          </div>
          <CodeBlock label="cURL" code={buildCreateAppCurl(baseUrl, sampleKey)} />
        </div>
      </div>

      <Modal
        isOpen={Boolean(revealedSecret)}
        onClose={() => setRevealedSecret(null)}
        title="Copy Your New API Key"
        description="AirOTA stores only a SHA-256 hash. This secret key will not be shown again."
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

            <div className="p-3 rounded-xl bg-zinc-950 text-emerald-400 font-mono text-xs break-all select-all">
              {revealedSecret.secret}
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => void handleCopySecret()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-medium"
              >
                {copiedSecret ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedSecret ? 'Copied!' : 'Copy Secret Key'}
              </button>
              <button
                type="button"
                onClick={() => setRevealedSecret(null)}
                className="px-4 py-2 rounded-lg text-xs font-medium text-zinc-600 hover:bg-zinc-100"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </Modal>
    </PageTransition>
  );
};

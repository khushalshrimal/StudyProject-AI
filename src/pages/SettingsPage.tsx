import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  CloudUpload,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  PlugZap,
  ShieldCheck,
  Trash2,
  WifiOff,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { guestDb } from '../lib/guestDb';
import {
  api,
  formatModelDisplayName,
  PROVIDER_CATALOG,
  type AIProviderId,
  type ConnectionStatus,
  type SafeAIConfig,
} from '../services/api';

interface SettingsPageProps {
  onConfigUpdated?: (cfg: SafeAIConfig) => void;
  onOpenSyncModal?: () => void;
}

const STATUS_BADGE: Record<
  ConnectionStatus,
  { className: string; Icon: React.ComponentType<{ className?: string }> }
> = {
  Connected: {
    className:
      'border-[#2c7a4b]/30 bg-[#e7f6ed] text-[#1f633a] dark:border-[#4ade80]/25 dark:bg-[#14291d] dark:text-[#6ee7a0]',
    Icon: CheckCircle2,
  },
  'Not Configured': {
    className:
      'border-black/10 bg-[#f2f4ef] text-[#5a6359] dark:border-white/10 dark:bg-white/[0.05] dark:text-[#98a296]',
    Icon: WifiOff,
  },
  'Connection Failed': {
    className:
      'border-[#d97706]/30 bg-[#fef3db] text-[#9a5508] dark:border-[#fbbf24]/25 dark:bg-[#2a2112] dark:text-[#fcd34d]',
    Icon: AlertTriangle,
  },
  'Invalid API Key': {
    className:
      'border-[#dc2626]/30 bg-[#fee8e7] text-[#a32222] dark:border-[#f87171]/25 dark:bg-[#2a1515] dark:text-[#fca5a5]',
    Icon: AlertTriangle,
  },
};

export const SettingsPage: React.FC<SettingsPageProps> = ({
  onConfigUpdated,
  onOpenSyncModal,
}) => {
  const { isAuthenticated, profile, user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [pendingGuestCount, setPendingGuestCount] = useState(0);
  const [config, setConfig] = useState<SafeAIConfig | null>(null);

  const [provider, setProvider] = useState<AIProviderId>('gemini');
  const [apiKey, setApiKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [model, setModel] = useState('gemini-3.8-flash');
  const [baseUrl, setBaseUrl] = useState('');

  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [verifiedModels, setVerifiedModels] = useState<string[] | null>(null);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);

  const activeMeta =
    PROVIDER_CATALOG.find((p) => p.id === provider) || PROVIDER_CATALOG[0];

  useEffect(() => {
    let mounted = true;
    api
      .getAIConfig()
      .then((data) => {
        if (!mounted) return;
        setConfig(data);
        if (data.configured && data.provider) {
          setProvider(data.provider);
          setModel(data.model || '');
          setBaseUrl(data.baseUrl || '');
        }
      })
      .catch((err) => {
        if (!mounted) return;
        setFeedback({
          type: 'error',
          text: err instanceof Error ? err.message : 'Failed to load settings.',
        });
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    if (isAuthenticated) {
      guestDb.getPendingSyncCounts().then((c) => {
        if (mounted) setPendingGuestCount(c.total);
      });
    }
    return () => {
      mounted = false;
    };
  }, [isAuthenticated]);

  const handleProviderSelect = (nextId: AIProviderId) => {
    setProvider(nextId);
    const meta = PROVIDER_CATALOG.find((p) => p.id === nextId)!;
    setModel(meta.defaultModel);
    setBaseUrl(meta.defaultBaseUrl);
    setVerifiedModels(null);
    setFeedback(null);
  };

  const handleTest = async () => {
    setTesting(true);
    setFeedback(null);
    try {
      const res = await api.testAIConnection({
        provider,
        apiKey: apiKey.trim() || undefined,
        model: model.trim() || activeMeta.defaultModel,
        baseUrl: baseUrl.trim() || undefined,
      });
      if (res.availableModels && res.availableModels.length > 0) {
        setVerifiedModels(res.availableModels);
      }
      setFeedback({
        type: res.ok ? 'success' : 'error',
        text: res.message,
      });
      if (!apiKey.trim()) {
        const refreshed = await api.getAIConfig();
        setConfig(refreshed);
        onConfigUpdated?.(refreshed);
      }
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Connection test failed.',
      });
    } finally {
      setTesting(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const saved = await api.saveAIConfig({
        provider,
        apiKey: apiKey.trim() || undefined,
        model: model.trim() || activeMeta.defaultModel,
        baseUrl: baseUrl.trim() || undefined,
      });
      setConfig(saved);
      setApiKey('');
      onConfigUpdated?.(saved);
      setFeedback({
        type: 'success',
        text: `Saved ${activeMeta.name} configuration securely on the server. Click "Test Connection" to verify.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to save configuration.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async () => {
    setRemoving(true);
    setFeedback(null);
    try {
      await api.deleteAIConfig();
      const refreshed = await api.getAIConfig();
      setConfig(refreshed);
      setApiKey('');
      onConfigUpdated?.(refreshed);
      setFeedback({
        type: 'info',
        text: 'API configuration removed. Your previously generated notes remain safe and accessible.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to remove configuration.',
      });
    } finally {
      setRemoving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center rounded-2xl border border-black/8 bg-white p-8 dark:border-white/[0.07] dark:bg-[#151916]">
        <Loader2 className="h-6 w-6 animate-spin text-[#7ea632]" />
      </div>
    );
  }

  const currentStatus: ConnectionStatus = config?.status || 'Not Configured';
  const badge = STATUS_BADGE[currentStatus];
  const BadgeIcon = badge.Icon;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Header */}
      <div className="rounded-2xl border border-black/8 bg-white p-6 shadow-xs dark:border-white/[0.07] dark:bg-[#151916]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#edf4de] px-3 py-1 text-[11px] font-semibold text-[#476418] dark:bg-[#232f1b] dark:text-[#bae068]">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>
                {isAuthenticated
                  ? 'Encrypted Server-Side Storage'
                  : 'Guest Mode · Browser-Encrypted Storage'}
              </span>
            </div>
            <h1 className="font-display mt-2.5 text-2xl font-bold text-[#141714] dark:text-[#f2f5f0]">
              AI Provider &amp; API Configuration
            </h1>
            <p className="mt-1 text-[13.5px] text-[#5c655b] dark:text-[#98a296]">
              Bring your own API key. Switching between Gemini, Claude, NVIDIA, or OpenAI never changes Studyproject AI&apos;s notes design or Hinglish quality.
            </p>
            {isAuthenticated && (
              <p className="mt-1.5 text-[12px] text-[#5f841d] dark:text-[#a9d155]">
                Signed in as {profile?.full_name || user?.email} ({user?.email})
              </p>
            )}
          </div>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] font-semibold ${badge.className}`}
          >
            <BadgeIcon className="h-3.5 w-3.5" />
            <span>{currentStatus}</span>
          </span>
        </div>

        {/* Active configuration summary */}
        {config?.configured && (
          <div className="mt-5 grid grid-cols-1 gap-3 rounded-xl border border-black/6 bg-[#f8faf5] p-4 dark:border-white/[0.06] dark:bg-[#1a1f1b] sm:grid-cols-3">
            <div>
              <div className="text-[11px] font-medium text-[#757e73] dark:text-[#7c867a]">
                Active Provider
              </div>
              <div className="mt-0.5 text-[13.5px] font-semibold text-[#141714] dark:text-[#f2f5f0]">
                {PROVIDER_CATALOG.find((p) => p.id === config.provider)?.name ||
                  config.provider}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-medium text-[#757e73] dark:text-[#7c867a]">
                Active Model
              </div>
              <div className="mt-0.5 truncate text-[13.5px] font-semibold text-[#141714] dark:text-[#f2f5f0]">
                {formatModelDisplayName(config.model)}{' '}
                <span className="font-mono text-[11px] font-normal text-[#757e73] dark:text-[#869084]">
                  ({config.model})
                </span>
              </div>
            </div>
            <div>
              <div className="text-[11px] font-medium text-[#757e73] dark:text-[#7c867a]">
                Stored Key (Masked)
              </div>
              <div className="mt-0.5 font-mono text-[12.5px] font-semibold text-[#5f841d] dark:text-[#a9d155]">
                {config.keyHint}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Configuration Form */}
      <form
        onSubmit={handleSave}
        className="space-y-6 rounded-2xl border border-black/8 bg-white p-6 shadow-xs dark:border-white/[0.07] dark:bg-[#151916]"
      >
        {/* Step 1: Select Provider */}
        <div>
          <label className="block text-[13px] font-semibold text-[#141714] dark:text-[#f2f5f0]">
            1. Select AI Provider
          </label>
          <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {PROVIDER_CATALOG.map((item) => {
              const selected = provider === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleProviderSelect(item.id)}
                  className={`rounded-xl border p-3.5 text-left transition-all ${
                    selected
                      ? 'border-[#8eb839] bg-[#eef5e1] ring-2 ring-[#a9d155]/25 dark:border-[#a9d155]/60 dark:bg-[#222e1b]'
                      : 'border-black/8 bg-[#fafbf8] hover:border-black/20 dark:border-white/[0.07] dark:bg-[#1a1f1b] dark:hover:border-white/20'
                  }`}
                >
                  <div className="text-[13.5px] font-semibold text-[#141714] dark:text-[#f2f5f0]">
                    {item.name}
                  </div>
                  <div className="mt-0.5 truncate font-mono text-[11px] text-[#6d766b] dark:text-[#869084]">
                    {item.defaultModel}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Provider Key Help Banner */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#8eb839]/25 bg-[#f4f8ec] px-4 py-3 text-[12.5px] text-[#3f5519] dark:border-[#a9d155]/20 dark:bg-[#182115] dark:text-[#c7d9b8]">
          <span>{activeMeta.instructions}</span>
          <a
            href={activeMeta.docsUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 font-semibold underline hover:opacity-80"
          >
            <span>Get API Key</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>

        {/* Step 2: API Key, Model, Base URL */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="md:col-span-2">
            <label
              htmlFor="api-key-input"
              className="block text-[13px] font-semibold text-[#141714] dark:text-[#f2f5f0]"
            >
              2. API Key{' '}
              {config?.configured && config.provider === provider && (
                <span className="font-normal text-[#6e776c] dark:text-[#869084]">
                  (Leave blank to keep existing key {config.keyHint})
                </span>
              )}
            </label>
            <div className="relative mt-1.5">
              <KeyRound className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#7c867a]" />
              <input
                id="api-key-input"
                type={showKey ? 'text' : 'password'}
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                autoComplete="off"
                placeholder={activeMeta.keyPlaceholder}
                className="h-11 w-full rounded-xl border border-black/10 bg-[#fafbf8] pr-11 pl-10 font-mono text-[13px] text-[#141714] placeholder-[#8b9489] focus:border-[#7ea632] focus:ring-2 focus:ring-[#a9d155]/20 focus:outline-none dark:border-white/10 dark:bg-[#101411] dark:text-[#f2f5f0]"
              />
              <button
                type="button"
                onClick={() => setShowKey((s) => !s)}
                aria-label={showKey ? 'Hide API key' : 'Show API key'}
                className="absolute top-1/2 right-3 -translate-y-1/2 rounded-md p-1 text-[#7c867a] hover:bg-black/5 dark:hover:bg-white/10"
              >
                {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="model-input"
              className="block text-[13px] font-semibold text-[#141714] dark:text-[#f2f5f0]"
            >
              3. Model Name
            </label>
            <input
              id="model-input"
              type="text"
              value={model}
              onChange={(e) => setModel(e.target.value)}
              placeholder={activeMeta.defaultModel}
              className="mt-1.5 h-11 w-full rounded-xl border border-black/10 bg-[#fafbf8] px-3.5 font-mono text-[13px] text-[#141714] focus:border-[#7ea632] focus:ring-2 focus:ring-[#a9d155]/20 focus:outline-none dark:border-white/10 dark:bg-[#101411] dark:text-[#f2f5f0]"
            />
            {activeMeta.suggestedModels.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {activeMeta.suggestedModels
                  .filter(
                    (m) =>
                      !verifiedModels ||
                      provider !== 'gemini' ||
                      verifiedModels.includes(m.id),
                  )
                  .map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setModel(m.id)}
                      className={`rounded-lg border px-2.5 py-1 text-[11.5px] font-medium transition-colors ${
                        model === m.id
                          ? 'border-[#8eb839] bg-[#edf4de] text-[#415f14] dark:border-[#a9d155]/40 dark:bg-[#232f1b] dark:text-[#bae068]'
                          : 'border-black/8 bg-black/[0.03] text-[#5c655b] hover:bg-black/[0.06] dark:border-white/10 dark:bg-white/[0.04] dark:text-[#98a296]'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
              </div>
            )}
          </div>

          <div>
            <label
              htmlFor="baseurl-input"
              className="block text-[13px] font-semibold text-[#141714] dark:text-[#f2f5f0]"
            >
              Base URL{' '}
              <span className="font-normal text-[#7c857b]">
                {activeMeta.requiresBaseUrl ? '(Required / Configurable)' : '(Optional)'}
              </span>
            </label>
            <input
              id="baseurl-input"
              type="url"
              value={baseUrl}
              onChange={(e) => setBaseUrl(e.target.value)}
              disabled={!activeMeta.requiresBaseUrl && provider !== 'openai'}
              placeholder={
                activeMeta.defaultBaseUrl || 'Managed by selected provider'
              }
              className="mt-1.5 h-11 w-full rounded-xl border border-black/10 bg-[#fafbf8] px-3.5 font-mono text-[13px] text-[#141714] disabled:cursor-not-allowed disabled:opacity-50 focus:border-[#7ea632] focus:ring-2 focus:ring-[#a9d155]/20 focus:outline-none dark:border-white/10 dark:bg-[#101411] dark:text-[#f2f5f0]"
            />
          </div>
        </div>

        {/* Feedback Banner */}
        {feedback && (
          <div
            role="status"
            className={`rounded-xl border px-4 py-3 text-[13px] font-medium ${
              feedback.type === 'success'
                ? 'border-[#2c7a4b]/30 bg-[#e7f6ed] text-[#1f633a] dark:border-[#4ade80]/25 dark:bg-[#14291d] dark:text-[#6ee7a0]'
                : feedback.type === 'error'
                  ? 'border-[#dc2626]/30 bg-[#fee8e7] text-[#a32222] dark:border-[#f87171]/25 dark:bg-[#2a1515] dark:text-[#fca5a5]'
                  : 'border-black/10 bg-[#f4f6f1] text-[#3f473e] dark:border-white/10 dark:bg-white/[0.04] dark:text-[#d0d8ce]'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-black/6 pt-4 dark:border-white/[0.06]">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleTest}
              disabled={testing}
              className="inline-flex items-center gap-2 rounded-xl border border-black/12 bg-white px-4 py-2.5 text-[13.5px] font-semibold text-[#141714] transition-colors hover:bg-[#f2f4ef] disabled:opacity-50 dark:border-white/12 dark:bg-[#1b201d] dark:text-[#f2f5f0] dark:hover:bg-[#232925]"
            >
              {testing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <PlugZap className="h-4 w-4 text-[#7ea632]" />
              )}
              <span>Test Connection</span>
            </button>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-[#8eb839] px-5 py-2.5 text-[13.5px] font-semibold text-[#0f1608] shadow-xs transition-all hover:bg-[#9ec947] disabled:opacity-50 dark:bg-[#b5d95b] dark:hover:bg-[#c3e46d]"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{config?.configured ? 'Update Configuration' : 'Save Configuration'}</span>
            </button>
          </div>

          {config?.configured && (
            <button
              type="button"
              onClick={handleRemove}
              disabled={removing}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#dc2626]/25 px-3.5 py-2 text-[13px] font-semibold text-[#b91c1c] transition-colors hover:bg-[#fee8e7] disabled:opacity-50 dark:border-[#f87171]/25 dark:text-[#fca5a5] dark:hover:bg-[#2a1515]"
            >
              <Trash2 className="h-4 w-4" />
              <span>Remove Key</span>
            </button>
          )}
        </div>

        <p className="text-[11.5px] text-[#757e73] dark:text-[#7c867a]">
          {isAuthenticated
            ? 'Security note: API keys are encrypted with AES-256-GCM on the server and are never stored in browser storage or returned to the frontend.'
            : 'Guest mode security note: Keys saved as a guest are encrypted locally with WebCrypto AES-GCM in IndexedDB, which is less isolated than server-side encryption. Sign in for server-side AES-256-GCM storage.'}
        </p>
      </form>

      {isAuthenticated && pendingGuestCount > 0 && onOpenSyncModal && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#8eb839]/35 bg-[#f4f8ec] p-5 dark:border-[#a9d155]/25 dark:bg-[#172014]">
          <div className="flex items-center gap-3">
            <CloudUpload className="h-5 w-5 text-[#5f841d] dark:text-[#bae068]" />
            <div>
              <div className="text-[14px] font-semibold text-[#141714] dark:text-[#f2f5f0]">
                Local Guest Data Available ({pendingGuestCount} item{pendingGuestCount === 1 ? '' : 's'})
              </div>
              <p className="text-[12.5px] text-[#5c655b] dark:text-[#98a296]">
                Sync your locally saved notes and attendance reports to your cloud account.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenSyncModal}
            className="rounded-xl bg-[#8eb839] px-4 py-2 text-[13px] font-semibold text-[#0f1608] hover:bg-[#9ec947] dark:bg-[#b5d95b]"
          >
            Sync My Data
          </button>
        </div>
      )}
    </div>
  );
};

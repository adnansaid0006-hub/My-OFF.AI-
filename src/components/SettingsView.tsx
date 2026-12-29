import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Database,
  Download,
  FileJson,
  Menu,
  Mic,
  Monitor,
  Palette,
  Smartphone,
  Sparkles,
  Trash2,
  Type,
  Volume2,
  Square,
} from 'lucide-react';
import { AppFontId, AssistantSettings, GeminiTtsVoice, VoiceMood } from '../types/assistant';
import { APP_FONTS, FontDefinition, getFontDefinition } from '../utils/fonts';
import { getAvailableVoices, speakTextSmart, stopSpeaking } from '../utils/speech';
import { formatBytes, getStorageBytes } from '../utils/storage';
import { APP_THEMES, getThemeDefinition } from '../utils/themes';

interface SettingsViewProps {
  settings: AssistantSettings;
  onUpdateSettings: (partial: Partial<AssistantSettings>) => void;
  counts: {
    sessions: number;
    messages: number;
    voiceNotes: number;
    notes: number;
    tasks: number;
  };
  currentAccountEmail: string | null;
  onOpenAccount: () => void;
  onExportJson: () => void;
  onClearAllData: () => void;
  onOpenMobileMenu: () => void;
  canInstall: boolean;
  isInstalled: boolean;
  isIos: boolean;
  onInstallApp: () => void;
}

const VOICE_LANGUAGES = [
  { code: 'ur-PK', label: 'Urdu — اردو (Pakistan)' },
  { code: 'ps-AF', label: 'Pashto — پښتو (Afghanistan/Pakistan)' },
  { code: 'en-US', label: 'English (US)' },
  { code: 'en-GB', label: 'English (UK)' },
  { code: 'ar-SA', label: 'Arabic' },
  { code: 'es-ES', label: 'Spanish' },
  { code: 'fr-FR', label: 'French' },
  { code: 'de-DE', label: 'German' },
];

const GEMINI_VOICES: { id: GeminiTtsVoice; label: string; group: 'Female' | 'Male'; desc: string }[] = [
  { id: 'Aoede', label: 'Aoede', group: 'Female', desc: 'Warm, sweet & natural (Default)' },
  { id: 'Kore', label: 'Kore', group: 'Female', desc: 'Soft, clear & gentle' },
  { id: 'Leda', label: 'Leda', group: 'Female', desc: 'Calm, smooth & soothing' },
  { id: 'Zephyr', label: 'Zephyr', group: 'Female', desc: 'Bright, cheerful & lively' },
  { id: 'Despina', label: 'Despina', group: 'Female', desc: 'Graceful & expressive' },
  { id: 'Puck', label: 'Puck', group: 'Male', desc: 'Friendly, calm & polite' },
  { id: 'Charon', label: 'Charon', group: 'Male', desc: 'Deep & composed' },
  { id: 'Orus', label: 'Orus', group: 'Male', desc: 'Crisp & steady' },
  { id: 'Fenrir', label: 'Fenrir', group: 'Male', desc: 'Firm & confident' },
];

const VOICE_MOODS: { id: VoiceMood; label: string; desc: string }[] = [
  { id: 'natural', label: 'Realistic', desc: 'Warm human tone' },
  { id: 'calm', label: 'Calm', desc: 'Soft & gentle pace' },
  { id: 'fast', label: 'Fast', desc: 'Quick & energetic' },
  { id: 'serious', label: 'Serious', desc: 'Formal & focused' },
  { id: 'funny', label: 'Funny', desc: 'Playful & cheerful' },
  { id: 'robotic', label: 'Robotic AI', desc: 'Futuristic synth' },
];

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  onUpdateSettings,
  counts,
  currentAccountEmail,
  onOpenAccount,
  onExportJson,
  onClearAllData,
  onOpenMobileMenu,
  canInstall,
  isInstalled,
  isIos,
  onInstallApp,
}) => {
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [storageBytes, setStorageBytes] = useState(() => getStorageBytes());
  const [geminiServerReady, setGeminiServerReady] = useState<boolean | null>(null);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>(() => getAvailableVoices());
  const [manifestJson, setManifestJson] = useState<string>('');
  const [manifestCopied, setManifestCopied] = useState(false);
  const [showManifestPreview, setShowManifestPreview] = useState(false);
  const [fontFilter, setFontFilter] = useState<'All' | FontDefinition['category']>('All');
  const [testingVoice, setTestingVoice] = useState(false);

  useEffect(() => {
    let active = true;
    fetch('./manifest.json')
      .then((res) => (res.ok ? res.text() : ''))
      .then((txt) => {
        if (active && txt.trim()) {
          setManifestJson(txt.trim());
        }
      })
      .catch(() => {
        // Ignore fetch failure offline
      });
    return () => {
      active = false;
    };
  }, []);

  const handleDownloadManifest = () => {
    if (!manifestJson) return;
    const blob = new Blob([manifestJson], { type: 'application/manifest+json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'manifest.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleCopyManifest = async () => {
    if (!manifestJson) return;
    try {
      await navigator.clipboard.writeText(manifestJson);
      setManifestCopied(true);
      setTimeout(() => setManifestCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  useEffect(() => {
    setStorageBytes(getStorageBytes());
  }, [counts]);

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const loadVoices = () => setVoices(getAvailableVoices());
    loadVoices();
    window.speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener?.('voiceschanged', loadVoices);
    };
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/health')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { geminiConfigured?: boolean } | null) => {
        if (active && data && typeof data.geminiConfigured === 'boolean') {
          setGeminiServerReady(data.geminiConfigured);
        }
      })
      .catch(() => {
        if (active) setGeminiServerReady(null);
      });
    return () => {
      active = false;
    };
  }, []);

  const renderSwitch = (
    checked: boolean,
    label: string,
    onChange: (next: boolean) => void
  ) => (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-300/60 ${
        checked ? 'bg-sky-500' : 'bg-slate-700'
      }`}
    >
      <span
        className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
          checked ? 'translate-x-6' : 'translate-x-1'
        }`}
      />
    </button>
  );

  return (
    <div className="flex h-full flex-col luma-ambient">
      {/* Header */}
      <header className="flex min-h-16 shrink-0 items-center border-b border-sky-200/12 px-4 pt-[env(safe-area-inset-top)] sm:px-6 bg-[#060f22]/75 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className={`${
              settings.mobileFrame ? 'flex' : 'md:hidden flex'
            } h-9 w-9 items-center justify-center rounded-lg text-slate-200 hover:bg-sky-900/40`}
          >
            <Menu className="h-5 w-5" />
          </button>
          <div>
            <h1 className="text-[15px] font-semibold tracking-tight text-white">Settings</h1>
            <p className="text-xs text-sky-200/75">Assistant preferences & offline storage</p>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto px-4 py-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-6">
        <div className="mx-auto max-w-2xl space-y-6">
          {/* Screen Layout: Mobile Phone Screen (430px) vs Full Desktop */}
          <section className="rounded-2xl bg-[#0a1730]/90 p-5 ring-1 ring-sky-300/30 space-y-3 backdrop-blur-sm">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <Smartphone className="h-4 w-4 text-sky-300" />
                <h2>Screen Layout</h2>
              </div>
              <span className="text-xs font-mono text-sky-200/85">
                {settings.mobileFrame ? 'Mobile Preview (430px)' : 'Auto Full Screen'}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2.5 border-t border-sky-200/12 pt-3">
              <button
                type="button"
                aria-pressed={Boolean(settings.mobileFrame)}
                onClick={() => onUpdateSettings({ mobileFrame: true })}
                className={`flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold transition-all ring-1 ${
                  settings.mobileFrame
                    ? 'bg-sky-500/20 text-sky-100 ring-sky-300 ring-2'
                    : 'bg-[#081226]/70 text-slate-300 ring-sky-200/15 hover:ring-sky-300/40'
                }`}
              >
                <Smartphone className="h-4 w-4" />
                <span>Mobile Preview (430px)</span>
              </button>
              <button
                type="button"
                aria-pressed={!settings.mobileFrame}
                onClick={() => onUpdateSettings({ mobileFrame: false })}
                className={`flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold transition-all ring-1 ${
                  !settings.mobileFrame
                    ? 'bg-sky-500/20 text-sky-100 ring-sky-300 ring-2'
                    : 'bg-[#081226]/70 text-slate-300 ring-sky-200/15 hover:ring-sky-300/40'
                }`}
              >
                <Monitor className="h-4 w-4" />
                <span>Auto Full Screen</span>
              </button>
            </div>
          </section>

          {/* Font Writing Style Gallery (28 Fonts) */}
          <section className="rounded-2xl bg-[#0a1730]/90 p-5 ring-1 ring-sky-300/30 space-y-4 backdrop-blur-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <Type className="h-4 w-4 text-sky-300" />
                <h2>Font Style ({APP_FONTS.length})</h2>
              </div>
              <span className="text-xs font-medium text-sky-200/90">
                {getFontDefinition(settings.fontFamily).label}
              </span>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {(['All', 'Modern', 'Handwriting', 'Classic', 'Mono', 'Urdu'] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setFontFilter(cat)}
                  className={`shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors ring-1 ${
                    fontFilter === cat
                      ? 'bg-sky-500/20 text-sky-100 ring-sky-300/60'
                      : 'bg-[#081226]/65 text-slate-300 ring-sky-200/15 hover:ring-sky-300/35'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-72 overflow-y-auto pr-1 border-t border-sky-200/12 pt-3">
              {APP_FONTS.filter((f) => fontFilter === 'All' || f.category === fontFilter).map((font) => {
                const active = (settings.fontFamily || 'jakarta') === font.id;
                return (
                  <button
                    key={font.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onUpdateSettings({ fontFamily: font.id as AppFontId })}
                    className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left transition-all ring-1 ${
                      active
                        ? 'bg-sky-500/18 ring-sky-300 ring-2'
                        : 'bg-[#081226]/70 ring-sky-200/15 hover:ring-sky-300/40'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div
                        className="truncate text-[13px] font-semibold text-white"
                        style={{ fontFamily: font.cssFamily }}
                      >
                        {font.label}
                      </div>
                      <div
                        className="truncate text-[11px] text-slate-400 mt-0.5"
                        style={{ fontFamily: font.cssFamily }}
                      >
                        {font.sample}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <span className="text-[9.5px] uppercase tracking-wide text-slate-400">
                        {font.category}
                      </span>
                      {active && <Check className="h-3.5 w-3.5 text-sky-300" />}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Theme & Appearance Selector (18 curated colors) */}
          <section className="rounded-2xl bg-[#0a1730]/90 p-5 ring-1 ring-sky-300/30 space-y-4 backdrop-blur-sm">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <Palette className="h-4 w-4 text-sky-300" />
                <h2>Theme &amp; Colors ({APP_THEMES.length})</h2>
              </div>
              <span className="text-xs font-medium text-sky-200/90">
                {getThemeDefinition(settings.theme).label}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 border-t border-sky-200/12 pt-4">
              {APP_THEMES.map((opt) => {
                const active = (settings.theme || 'dark') === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onUpdateSettings({ theme: opt.id })}
                    className={`flex flex-col items-start gap-2 rounded-xl p-3 text-left transition-all ring-1 ${
                      active
                        ? 'bg-sky-500/15 ring-sky-300 ring-2'
                        : 'bg-[#081226]/70 ring-sky-200/15 hover:ring-sky-300/40'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between">
                      <span
                        className={`h-6 w-6 rounded-full bg-gradient-to-br ${opt.swatch} ring-1 ring-white/40 shadow`}
                      />
                      <div className="flex items-center gap-1">
                        <span className="text-[9.5px] font-medium uppercase tracking-wide text-slate-400">
                          {opt.isLight ? 'Light' : 'Dark'}
                        </span>
                        {active && <Check className="h-3.5 w-3.5 text-sky-300" />}
                      </div>
                    </div>
                    <div className="min-w-0 w-full">
                      <div className="truncate text-xs font-semibold text-white">{opt.label}</div>
                      <div className="truncate text-[10.5px] text-slate-400 leading-tight mt-0.5">
                        {opt.subtitle}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* App Manifest (manifest.json) — APK / PWABuilder Ready */}
          <section className="rounded-2xl bg-[#0a1730]/90 p-5 ring-1 ring-sky-300/30 space-y-4 backdrop-blur-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <FileJson className="h-4 w-4 text-sky-300" />
                <h2>App Manifest (manifest.json)</h2>
              </div>
              <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-200 ring-1 ring-emerald-400/30">
                <CheckCircle2 className="h-3 w-3" />
                <span>Mobile APK Ready</span>
              </span>
            </div>

            <div className="border-t border-sky-200/12 pt-4 space-y-3">
              <p className="text-xs leading-relaxed text-sky-100/80">
                <span className="font-mono text-white">/manifest.json</span> aur mobile portrait
                icons (<span className="font-mono text-white">192×192 / 512×512 / maskable</span>)
                <span className="font-mono text-white"> index.html</span> ke saath link aur verify
                ho chuke hain. Pehle app ko <strong className="text-white">Publish</strong> karein,
                phir apna live public HTTPS URL (dev/preview URL nahi){' '}
                <strong className="text-sky-200">pwabuilder.com</strong> par dalein.
              </p>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={!manifestJson}
                  onClick={handleDownloadManifest}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-br from-sky-200 via-sky-400 to-blue-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:brightness-110 transition-all disabled:opacity-50"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Download manifest.json</span>
                </button>

                <button
                  type="button"
                  disabled={!manifestJson}
                  onClick={() => void handleCopyManifest()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-sky-400/15 px-3 py-2 text-xs font-medium text-sky-100 ring-1 ring-sky-300/30 hover:bg-sky-400/25 transition-colors disabled:opacity-50"
                >
                  {manifestCopied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-300" />
                      <span>Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copy JSON</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  disabled={!manifestJson}
                  onClick={() => setShowManifestPreview((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800/85 px-3 py-2 text-xs font-medium text-slate-200 ring-1 ring-slate-700 hover:bg-slate-700 transition-colors disabled:opacity-50"
                >
                  <span>{showManifestPreview ? 'Hide JSON' : 'View JSON'}</span>
                </button>
              </div>

              {showManifestPreview && manifestJson && (
                <pre className="max-h-60 overflow-auto rounded-xl bg-[#040a18] p-3 font-mono text-[11px] leading-relaxed text-sky-100 ring-1 ring-sky-200/15">
                  {manifestJson}
                </pre>
              )}
            </div>
          </section>

          {/* AI & Reasoning Section */}
          <section className="rounded-2xl bg-[#0a1730]/85 p-5 ring-1 ring-sky-200/15 space-y-4 backdrop-blur-sm">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Sparkles className="h-4 w-4 text-sky-300" />
              <h2>Assistant Engine</h2>
            </div>

            <div className="flex items-start justify-between gap-4 border-t border-slate-800/70 pt-4">
              <div>
                <div className="text-sm font-medium text-slate-100">Gemini Online Mode</div>
                <p className="mt-1 text-xs leading-relaxed text-slate-400">
                  Routes open-ended prompts through the server to Gemini while keeping local
                  commands like <span className="font-mono text-slate-300">Add task:</span> and{' '}
                  <span className="font-mono text-slate-300">Save note:</span> instant and offline.
                </p>
                {geminiServerReady === false && (
                  <p className="mt-2 text-xs text-amber-300/90">
                    Server key not detected yet. Add GEMINI_API_KEY in Settings &gt; Secrets to
                    enable online replies.
                  </p>
                )}
              </div>
              {renderSwitch(settings.geminiOnlineEnabled, 'Toggle Gemini Online Mode', (next) =>
                onUpdateSettings({ geminiOnlineEnabled: next })
              )}
            </div>

            <div className="flex items-start justify-between gap-4 border-t border-slate-800/70 pt-4">
              <div>
                <div className="text-sm font-medium text-slate-100">
                  Include Local Workspace Context
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-400">
                  When Gemini Online mode is on, attach a concise read-only snapshot of your
                  pending tasks and recent notes so answers stay relevant.
                </p>
              </div>
              {renderSwitch(
                settings.includeWorkspaceContext,
                'Toggle workspace context sharing',
                (next) => onUpdateSettings({ includeWorkspaceContext: next })
              )}
            </div>
          </section>

          {/* Voice & Accessibility Section */}
          <section className="rounded-2xl bg-[#0a1730]/85 p-5 ring-1 ring-sky-200/15 space-y-4 backdrop-blur-sm">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Mic className="h-4 w-4 text-sky-300" />
              <h2>Voice & Experience</h2>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-t border-slate-800/70 pt-4">
              <div>
                <label htmlFor="voice-lang" className="text-sm font-medium text-slate-100">
                  Voice Input Language
                </label>
                <p className="mt-0.5 text-xs text-slate-400">
                  Used by the browser Web Speech API microphone in Chat Assistant.
                </p>
              </div>
              <select
                id="voice-lang"
                value={settings.voiceLang}
                onChange={(e) => onUpdateSettings({ voiceLang: e.target.value })}
                className="rounded-lg bg-[#111824] px-3 py-2 text-xs text-slate-100 ring-1 ring-slate-700/90 focus:outline-none focus:ring-teal-400/50"
              >
                {VOICE_LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-start justify-between gap-4 border-t border-slate-800/70 pt-4">
              <div>
                <div className="text-sm font-medium text-slate-100">Auto-Speak Replies</div>
                <p className="mt-1 text-xs text-slate-400">
                  OF.Ai reads every assistant reply out loud using your selected voice so you can
                  talk live hands-free.
                </p>
              </div>
              {renderSwitch(settings.autoSpeak, 'Toggle auto-speak replies', (next) =>
                onUpdateSettings({ autoSpeak: next })
              )}
            </div>

            {/* Voice Library (5 Female + 4 Male) */}
            <div className="border-t border-slate-800/70 pt-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-medium text-slate-100">
                    Voice Library ({GEMINI_VOICES.length} Voices)
                  </div>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Choose a natural female or male voice for Urdu, Pashto &amp; English.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (testingVoice) {
                      stopSpeaking();
                      setTestingVoice(false);
                      return;
                    }
                    setTestingVoice(true);
                    const sample =
                      settings.voiceLang?.startsWith('ur')
                        ? 'السلام علیکم، میں آف اے آئی ہوں۔ میں آپ کی کیا مدد کر سکتی ہوں؟'
                        : settings.voiceLang?.startsWith('ps')
                          ? 'سلام، زه آف اے آئی یم، څنګه مرسته کولی شم؟'
                          : 'Hello! I am OFF.Ai. How can I help you today?';
                    void speakTextSmart(sample, {
                      lang: settings.voiceLang || 'ur-PK',
                      ttsVoice: settings.ttsVoice,
                      voiceMood: settings.voiceMood || 'natural',
                      voiceName: settings.voiceName,
                      rate: settings.voiceRate,
                      useOnlineTts: settings.geminiOnlineEnabled,
                      onEnd: () => setTestingVoice(false),
                    });
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-500 transition-colors"
                >
                  {testingVoice ? (
                    <>
                      <Square className="h-3 w-3 fill-current" />
                      <span>Stop</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="h-3.5 w-3.5" />
                      <span>Test Voice</span>
                    </>
                  )}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {GEMINI_VOICES.map((v) => {
                  const active = settings.ttsVoice === v.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onUpdateSettings({ ttsVoice: v.id })}
                      className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-left transition-all ring-1 ${
                        active
                          ? 'bg-sky-500/20 ring-sky-300 ring-2'
                          : 'bg-[#081226]/70 ring-sky-200/15 hover:ring-sky-300/40'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-semibold text-white">{v.label}</span>
                          <span
                            className={`rounded px-1.5 py-0.5 text-[9.5px] font-medium ${
                              v.group === 'Female'
                                ? 'bg-pink-500/20 text-pink-200'
                                : 'bg-sky-500/20 text-sky-200'
                            }`}
                          >
                            {v.group}
                          </span>
                        </div>
                        <div className="truncate text-[10.5px] text-slate-400 mt-0.5">{v.desc}</div>
                      </div>
                      {active && <Check className="h-3.5 w-3.5 shrink-0 text-sky-300" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Voice Mood / Style Modes */}
            <div className="border-t border-slate-800/70 pt-4 space-y-2.5">
              <div>
                <div className="text-sm font-medium text-slate-100">
                  Voice Style &amp; Mood
                </div>
                <p className="mt-0.5 text-xs text-slate-400">
                  Switch between realistic human, calm, fast, serious, funny, or robotic AI delivery.
                </p>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {VOICE_MOODS.map((m) => {
                  const active = (settings.voiceMood || 'natural') === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onUpdateSettings({ voiceMood: m.id })}
                      className={`rounded-xl px-3 py-2 text-left transition-all ring-1 ${
                        active
                          ? 'bg-sky-500/20 ring-sky-300 ring-2'
                          : 'bg-[#081226]/70 ring-sky-200/15 hover:ring-sky-300/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-semibold text-white">{m.label}</span>
                        {active && <Check className="h-3 w-3 text-sky-300" />}
                      </div>
                      <div className="text-[10px] text-slate-400 mt-0.5 truncate">{m.desc}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-t border-slate-800/70 pt-4">
              <div>
                <label htmlFor="voice-name" className="text-sm font-medium text-slate-100">
                  Offline Fallback Voice
                </label>
                <p className="mt-0.5 text-xs text-slate-400">
                  Device browser voice used only when offline (custom voice cloning is not
                  supported in browsers).
                </p>
              </div>
              <select
                id="voice-name"
                value={settings.voiceName}
                onChange={(e) => onUpdateSettings({ voiceName: e.target.value })}
                className="max-w-[240px] rounded-lg bg-[#111824] px-3 py-2 text-xs text-slate-100 ring-1 ring-slate-700/90 focus:outline-none focus:ring-teal-400/50"
              >
                <option value="">Auto (match reply language)</option>
                {voices.map((voice) => (
                  <option key={`${voice.name}-${voice.lang}`} value={voice.name}>
                    {voice.name} ({voice.lang})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center justify-between gap-4 border-t border-slate-800/70 pt-4">
              <div>
                <label htmlFor="voice-rate" className="text-sm font-medium text-slate-100">
                  Speech Speed
                </label>
                <p className="mt-0.5 text-xs font-mono tabular-nums text-slate-400">
                  {settings.voiceRate.toFixed(1)}x
                </p>
              </div>
              <input
                id="voice-rate"
                type="range"
                min="0.8"
                max="1.6"
                step="0.05"
                value={settings.voiceRate}
                onChange={(e) => onUpdateSettings({ voiceRate: Number(e.target.value) })}
                className="w-36 accent-sky-400"
              />
            </div>

            <div className="flex items-start justify-between gap-4 border-t border-slate-800/70 pt-4">
              <div>
                <div className="text-sm font-medium text-slate-100">Reduced Motion</div>
                <p className="mt-1 text-xs text-slate-400">
                  Minimize message transitions and microphone pulse animations.
                </p>
              </div>
              {renderSwitch(settings.reducedMotion, 'Toggle reduced motion', (next) =>
                onUpdateSettings({ reducedMotion: next })
              )}
            </div>
          </section>

          {/* Mobile App Install (PWA) Section */}
          <section className="rounded-2xl bg-[#0a1730]/85 p-5 ring-1 ring-sky-200/15 space-y-4 backdrop-blur-sm">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Smartphone className="h-4 w-4 text-sky-300" />
              <h2>Install Mobile App (Offline)</h2>
            </div>

            <div className="border-t border-slate-800/70 pt-4 space-y-3">
              {isInstalled ? (
                <div className="flex items-center gap-2 text-xs text-teal-200">
                  <CheckCircle2 className="h-4 w-4 text-teal-300 shrink-0" />
                  <span>OF.Ai is installed on this device and ready to launch from your home screen.</span>
                </div>
              ) : (
                <>
                  <p className="text-xs leading-relaxed text-slate-400">
                    Install <strong className="text-slate-200">OF.Ai</strong> directly on your
                    phone&apos;s home screen as an offline-ready mobile app (PWA) with camera and
                    voice support — no separate APK or ZIP download required.
                  </p>

                  {canInstall && (
                    <button
                      type="button"
                      onClick={onInstallApp}
                      className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-br from-teal-400 to-sky-400 px-4 py-2 text-xs font-semibold text-slate-950 hover:brightness-110 transition-all"
                    >
                      <Smartphone className="h-4 w-4" />
                      <span>Install OF.Ai Mobile App</span>
                    </button>
                  )}

                  <div className="rounded-xl bg-[#0a0f16] p-3.5 ring-1 ring-slate-800/80 text-xs leading-relaxed text-slate-300 space-y-1.5">
                    {isIos ? (
                      <>
                        <div className="font-medium text-teal-200">On iPhone / iPad (Safari):</div>
                        <p className="text-slate-400">
                          Tap the <strong className="text-slate-200">Share</strong> button at the
                          bottom, then choose <strong className="text-slate-200">Add to Home Screen</strong>.
                        </p>
                      </>
                    ) : (
                      <>
                        <div className="font-medium text-teal-200">On Android / Chrome:</div>
                        <p className="text-slate-400">
                          Tap the browser menu (<strong className="text-slate-200">⋮</strong>) and
                          select <strong className="text-slate-200">Install app</strong> or{' '}
                          <strong className="text-slate-200">Add to Home screen</strong>.
                        </p>
                      </>
                    )}
                  </div>
                </>
              )}
            </div>
          </section>

          {/* Data & Offline Storage Section */}
          <section className="rounded-2xl bg-[#0a1730]/85 p-5 ring-1 ring-sky-200/15 space-y-4 backdrop-blur-sm">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Database className="h-4 w-4 text-sky-300" />
              <h2>Offline Data & Backup</h2>
            </div>

            <div className="border-t border-sky-200/12 pt-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#061024] px-3.5 py-2.5 ring-1 ring-sky-300/20">
                <div className="text-xs text-slate-200">
                  Account:{' '}
                  <span className="font-mono text-sky-200">
                    {currentAccountEmail ?? 'Not signed in'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onOpenAccount}
                  className="rounded-lg bg-sky-400/20 px-3 py-1 text-xs font-medium text-white ring-1 ring-sky-300/35 hover:bg-sky-400/30"
                >
                  {currentAccountEmail ? 'Manage Account' : 'Sign Up / Log In'}
                </button>
              </div>

              <div className="text-xs text-sky-100/75 font-mono tabular-nums">
                {counts.sessions} chats · {counts.messages} messages · {counts.voiceNotes} voice notes ·{' '}
                {counts.notes} notes · {counts.tasks} tasks ·{' '}
                {formatBytes(storageBytes)} stored locally
              </div>
              <p className="text-xs leading-relaxed text-slate-400">
                Everything is automatically saved to your browser&apos;s localStorage and persists
                across refreshes without an internet connection.
              </p>

              <div className="mt-4 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onExportJson}
                  className="inline-flex items-center gap-2 rounded-xl bg-slate-800 px-4 py-2 text-xs font-medium text-slate-100 ring-1 ring-slate-700 hover:bg-slate-700 transition-colors"
                >
                  <Download className="h-4 w-4 text-sky-300" />
                  <span>Export Data (JSON)</span>
                </button>

                <button
                  type="button"
                  onClick={() => setConfirmClearOpen(true)}
                  className="inline-flex items-center gap-2 rounded-xl bg-rose-500/12 px-4 py-2 text-xs font-medium text-rose-200 ring-1 ring-rose-500/30 hover:bg-rose-500/20 transition-colors"
                >
                  <Trash2 className="h-4 w-4" />
                  <span>Clear Data</span>
                </button>
              </div>
            </div>
          </section>

          <p className="text-center text-xs text-slate-500 pb-2">
            OFF.Ai — AI Digital Assistant
          </p>
        </div>
      </div>

      {/* In-app Confirmation Modal for Clear Data */}
      {confirmClearOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="clear-data-title"
        >
          <div className="w-full max-w-sm rounded-2xl bg-[#0f1520] p-6 ring-1 ring-slate-700/80 shadow-2xl animate-fade-up">
            <div className="flex items-center gap-2.5 text-rose-300">
              <AlertTriangle className="h-5 w-5 shrink-0" />
              <h3 id="clear-data-title" className="text-base font-semibold text-slate-50">
                Clear all local data?
              </h3>
            </div>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-400">
              This will permanently remove all chat messages, notes, tasks, and reset settings in
              this browser. Consider exporting a JSON backup first.
            </p>
            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmClearOpen(false)}
                className="rounded-lg px-3.5 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onClearAllData();
                  setConfirmClearOpen(false);
                }}
                className="rounded-lg bg-rose-500 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-400 transition-colors"
              >
                Delete Everything
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

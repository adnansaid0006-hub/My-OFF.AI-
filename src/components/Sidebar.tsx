import React from 'react';
import {
  AudioLines,
  CheckSquare,
  FileText,
  ImagePlus,
  LayoutList,
  MessageSquare,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Settings,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trash2,
  Type,
  User,
  Wifi,
  WifiOff,
  X,
  Monitor,
} from 'lucide-react';
import { AppFontId, AppTheme, ChatSession, LocalAccount, NavSection } from '../types/assistant';
import { APP_FONTS } from '../utils/fonts';
import { APP_THEMES } from '../utils/themes';

interface SidebarProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  sessions: ChatSession[];
  activeSessionId: string;
  onSelectSession: (id: string) => void;
  onNewChat: () => void;
  onDeleteSession: (id: string) => void;
  voiceNotesCount: number;
  notesCount: number;
  pendingTasksCount: number;
  currentAccount: LocalAccount | null;
  onOpenAccount: () => void;
  geminiOnlineEnabled: boolean;
  onToggleGeminiOnline: () => void;
  isBrowserOnline: boolean;
  canInstall: boolean;
  onInstallApp: () => void;
  theme: AppTheme;
  onChangeTheme: (theme: AppTheme) => void;
  fontFamily: AppFontId;
  onChangeFont: (font: AppFontId) => void;
  mobileFrame: boolean;
  onToggleMobileFrame: () => void;
  forceMobileDrawer?: boolean;
}

interface NavItem {
  id: NavSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  count?: number;
}

export const LumaMark: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="offAiMarkGrad" x1="4" y1="4" x2="28" y2="28" gradientUnits="userSpaceOnUse">
        <stop stopColor="#bae6fd" />
        <stop offset="0.52" stopColor="#38bdf8" />
        <stop offset="1" stopColor="#2563eb" />
      </linearGradient>
    </defs>
    <path
      d="M16 3C17.2 10.6 21.4 14.8 29 16C21.4 17.2 17.2 21.4 16 29C14.8 21.4 10.6 17.2 3 16C10.6 14.8 14.8 10.6 16 3Z"
      fill="url(#offAiMarkGrad)"
    />
  </svg>
);

export const Sidebar: React.FC<SidebarProps> = ({
  activeSection,
  onSelectSection,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  sessions,
  activeSessionId,
  onSelectSession,
  onNewChat,
  onDeleteSession,
  voiceNotesCount,
  notesCount,
  pendingTasksCount,
  currentAccount,
  onOpenAccount,
  geminiOnlineEnabled,
  onToggleGeminiOnline,
  isBrowserOnline,
  canInstall,
  onInstallApp,
  theme,
  onChangeTheme,
  fontFamily,
  onChangeFont,
  mobileFrame,
  onToggleMobileFrame,
  forceMobileDrawer = false,
}) => {
  const navItems: NavItem[] = [
    { id: 'chat', label: 'Chat Assistant', icon: MessageSquare },
    { id: 'features', label: 'Features', icon: LayoutList },
    { id: 'voice-notes', label: 'Voice Notes', icon: AudioLines, count: voiceNotesCount },
    { id: 'notes', label: 'Smart Notes', icon: FileText, count: notesCount },
    { id: 'tasks', label: 'Tasks & Reminders', icon: CheckSquare, count: pendingTasksCount },
    { id: 'enhancer', label: '4K Enhancer', icon: ImagePlus },
    { id: 'payment-check', label: 'Payment Check', icon: ShieldCheck },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const handleNavClick = (section: NavSection) => {
    onSelectSection(section);
    onCloseMobile();
  };

  const renderContent = (isMobileDrawer: boolean) => {
    const compact = !isMobileDrawer && collapsed;

    return (
      <div
        className={`flex h-full flex-col bg-[#060f22]/95 border-r border-sky-200/12 select-none backdrop-blur-md ${
          isMobileDrawer ? 'pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]' : ''
        }`}
      >
        {/* Brand header */}
        <div
          className={`flex h-16 shrink-0 items-center border-b border-sky-900/40 ${
            compact ? 'justify-center px-2' : 'justify-between px-4'
          }`}
        >
          {!compact && (
            <button
              type="button"
              onClick={() => handleNavClick('chat')}
              className="flex items-center gap-2.5 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/50 rounded-lg"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-sky-500/25 to-blue-600/20 ring-1 ring-sky-400/35">
                <LumaMark className="h-4 w-4" />
              </div>
              <div className="leading-tight">
                <div className="text-[15px] font-semibold tracking-tight text-slate-50">OFF.Ai</div>
                <div className="text-[11px] text-sky-300/80">AI Digital Assistant</div>
              </div>
            </button>
          )}

          {isMobileDrawer ? (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-sky-950/60 hover:text-slate-100 transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-sky-950/60 hover:text-slate-100 transition-colors"
            >
              {collapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </button>
          )}
        </div>

        {/* Scrollable navigation + saved chats */}
        <div className="flex-1 min-h-0 overflow-y-auto px-3 py-3 space-y-4">
          <nav className="space-y-0.5" aria-label="Primary navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  title={compact ? item.label : undefined}
                  aria-current={active ? 'page' : undefined}
                  className={`group flex w-full items-center rounded-xl text-[13.5px] font-medium transition-all ${
                    compact ? 'justify-center px-2 py-2.5' : 'justify-between px-3 py-2'
                  } ${
                    active
                      ? 'bg-sky-500/15 text-sky-100 ring-1 ring-sky-400/35'
                      : 'text-slate-400 hover:bg-sky-950/45 hover:text-slate-100'
                  }`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon
                      className={`h-[17px] w-[17px] shrink-0 transition-colors ${
                        active ? 'text-sky-300' : 'text-slate-400 group-hover:text-sky-200'
                      }`}
                    />
                    {!compact && <span className="truncate">{item.label}</span>}
                  </span>

                  {!compact && typeof item.count === 'number' && (
                    <span
                      className={`font-mono text-[11px] tabular-nums ${
                        active ? 'text-sky-300/90' : 'text-slate-500 group-hover:text-slate-300'
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Saved Chats List */}
          {!compact && (
            <div className="border-t border-sky-900/40 pt-3 space-y-1.5">
              <div className="flex items-center justify-between px-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-sky-300/75">
                  Chats ({sessions.length})
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onNewChat();
                    onCloseMobile();
                  }}
                  title="Start a new chat"
                  className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-sky-300 hover:bg-sky-500/15 transition-colors"
                >
                  <Plus className="h-3 w-3" />
                  <span>New</span>
                </button>
              </div>

              <div className="space-y-0.5 max-h-48 overflow-y-auto pr-0.5">
                {sessions.map((session) => {
                  const isActive =
                    activeSection === 'chat' && session.id === activeSessionId;
                  return (
                    <div
                      key={session.id}
                      className={`group flex items-center gap-1 rounded-lg px-2 py-1.5 transition-colors ${
                        isActive
                          ? 'bg-sky-500/15 text-sky-100 ring-1 ring-sky-400/25'
                          : 'text-slate-400 hover:bg-sky-950/40 hover:text-slate-200'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onSelectSession(session.id);
                          onCloseMobile();
                        }}
                        className="flex-1 min-w-0 text-left"
                      >
                        <div dir="auto" className="truncate text-xs font-medium">
                          {session.title}
                        </div>
                      </button>
                      {sessions.length > 1 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteSession(session.id);
                          }}
                          aria-label={`Delete chat ${session.title}`}
                          className="opacity-0 group-hover:opacity-100 flex h-5 w-5 shrink-0 items-center justify-center rounded text-slate-500 hover:bg-rose-500/20 hover:text-rose-300 transition-all"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Bottom area: Font Picker + Quick Theme Switcher + Mobile Frame + Account + Install + Online switch */}
        <div className="shrink-0 border-t border-sky-900/40 p-3 space-y-2">
          {/* Font Writing Style Selector (28 curated fonts) */}
          {!compact && (
            <div className="rounded-xl bg-[#0b182e]/90 px-3 py-2 ring-1 ring-sky-900/60 space-y-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="sidebar-font-select"
                  className="flex items-center gap-1.5 text-[11px] font-medium text-slate-300"
                >
                  <Type className="h-3.5 w-3.5 text-sky-300" />
                  <span>Font Style ({APP_FONTS.length})</span>
                </label>
                <button
                  type="button"
                  onClick={() => handleNavClick('settings')}
                  className="text-[10.5px] font-medium text-sky-300 hover:underline"
                >
                  Gallery
                </button>
              </div>
              <select
                id="sidebar-font-select"
                value={fontFamily}
                onChange={(e) => onChangeFont(e.target.value as AppFontId)}
                className="w-full rounded-lg bg-[#071124] px-2.5 py-1.5 text-[11.5px] text-slate-100 ring-1 ring-sky-200/20 focus:outline-none focus:ring-sky-400/60"
              >
                {(['Modern', 'Handwriting', 'Classic', 'Mono', 'Urdu'] as const).map((cat) => (
                  <optgroup key={cat} label={cat}>
                    {APP_FONTS.filter((f) => f.category === cat).map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.label}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>
          )}

          {/* Quick 18-theme color swatch strip */}
          {!compact ? (
            <div className="rounded-xl bg-[#0b182e]/90 px-3 py-2 ring-1 ring-sky-900/60 space-y-2">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-[11px] font-medium text-slate-300">
                  <Palette className="h-3.5 w-3.5 text-sky-300" />
                  <span>Themes ({APP_THEMES.length})</span>
                </span>
                <button
                  type="button"
                  onClick={() => handleNavClick('settings')}
                  className="text-[10.5px] font-medium text-sky-300 hover:underline"
                >
                  View all
                </button>
              </div>
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {APP_THEMES.map((t) => {
                  const active = theme === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      title={t.label}
                      aria-label={`Switch to ${t.label}`}
                      onClick={() => onChangeTheme(t.id)}
                      style={{ backgroundColor: t.dotColor }}
                      className={`h-5 w-5 shrink-0 rounded-full transition-transform ${
                        active
                          ? 'ring-2 ring-white scale-110'
                          : 'ring-1 ring-white/25 opacity-80 hover:opacity-100'
                      }`}
                    />
                  );
                })}
              </div>
            </div>
          ) : (
            <button
              type="button"
              title="Cycle theme (18 colors)"
              aria-label="Cycle theme"
              onClick={() => {
                const idx = APP_THEMES.findIndex((t) => t.id === theme);
                const next = APP_THEMES[(idx + 1) % APP_THEMES.length].id;
                onChangeTheme(next);
              }}
              className="flex w-full items-center justify-center rounded-xl bg-[#0b182e] py-2 text-sky-300 ring-1 ring-sky-900/60 hover:ring-sky-400/35"
            >
              <Palette className="h-4 w-4" />
            </button>
          )}

          {/* Mobile / Desktop Screen Toggle */}
          <button
            type="button"
            onClick={onToggleMobileFrame}
            title={mobileFrame ? 'Switch to Full Desktop Screen' : 'Switch to Mobile Phone Screen'}
            className={`flex w-full items-center rounded-xl bg-[#0b182e] text-slate-200 ring-1 ring-sky-900/60 hover:ring-sky-400/35 transition-colors ${
              compact ? 'justify-center py-2 px-2' : 'justify-between gap-2 px-3 py-2 text-xs'
            }`}
          >
            <span className="flex items-center gap-2 min-w-0">
              {mobileFrame ? (
                <Monitor className="h-4 w-4 shrink-0 text-sky-300" />
              ) : (
                <Smartphone className="h-4 w-4 shrink-0 text-sky-300" />
              )}
              {!compact && (
                <span className="truncate font-medium">
                  {mobileFrame ? 'Full Screen View' : 'Mobile Screen View'}
                </span>
              )}
            </span>
            {!compact && (
              <span className="text-[10px] font-mono text-sky-300/80 shrink-0">
                {mobileFrame ? '430px' : 'Wide'}
              </span>
            )}
          </button>

          {/* Account button */}
          <button
            type="button"
            onClick={onOpenAccount}
            title={currentAccount ? currentAccount.email : 'Sign In / Create Account'}
            className={`flex w-full items-center rounded-xl bg-[#0b182e] text-slate-200 ring-1 ring-sky-900/60 hover:ring-sky-400/35 transition-colors ${
              compact ? 'justify-center py-2 px-2' : 'gap-2.5 px-3 py-2 text-xs'
            }`}
          >
            <User className="h-4 w-4 shrink-0 text-sky-300" />
            {!compact && (
              <span className="truncate font-medium">
                {currentAccount ? currentAccount.email : 'Sign In / Account'}
              </span>
            )}
          </button>

          {canInstall && (
            <button
              type="button"
              onClick={onInstallApp}
              title="Install OFF.Ai App"
              className={`flex w-full items-center justify-center gap-2 rounded-xl bg-sky-500/15 text-sky-200 ring-1 ring-sky-400/35 hover:bg-sky-500/25 transition-colors ${
                compact ? 'py-2 px-2' : 'py-2 px-3 text-xs font-medium'
              }`}
            >
              <Smartphone className="h-4 w-4 shrink-0 text-sky-300" />
              {!compact && <span>Install Mobile / Desktop App</span>}
            </button>
          )}

          {compact ? (
            <div className="space-y-1.5">
              <button
                type="button"
                onClick={onNewChat}
                title="New Chat"
                className="flex w-full items-center justify-center rounded-xl bg-sky-500/20 py-2 text-sky-200 ring-1 ring-sky-400/35 hover:bg-sky-500/30"
              >
                <Plus className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onToggleGeminiOnline}
                title={geminiOnlineEnabled ? 'Gemini Online' : 'Offline Mode'}
                aria-label="Toggle Gemini Online mode"
                className={`flex w-full items-center justify-center rounded-xl py-2 transition-colors ${
                  geminiOnlineEnabled
                    ? 'bg-sky-500/15 text-sky-300 ring-1 ring-sky-400/30'
                    : 'bg-slate-800/60 text-slate-400'
                }`}
              >
                {geminiOnlineEnabled ? (
                  <Sparkles className="h-4 w-4" />
                ) : (
                  <WifiOff className="h-4 w-4" />
                )}
              </button>
            </div>
          ) : (
            <div className="rounded-xl bg-[#0b182e]/90 p-2.5 ring-1 ring-sky-900/60 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-medium text-slate-100 min-w-0">
                  {geminiOnlineEnabled ? (
                    <Sparkles className="h-3.5 w-3.5 shrink-0 text-sky-300" />
                  ) : isBrowserOnline ? (
                    <Wifi className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  ) : (
                    <WifiOff className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                  )}
                  <span className="truncate">
                    {geminiOnlineEnabled ? 'Gemini Online' : 'Offline Mode'}
                  </span>
                </div>

                {/* Small New Chat button right beside Gemini Online toggle */}
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      onNewChat();
                      onCloseMobile();
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-sky-500/18 px-2 py-1 text-[10.5px] font-semibold text-sky-200 ring-1 ring-sky-400/35 hover:bg-sky-500/30 transition-colors"
                  >
                    <Plus className="h-3 w-3" />
                    <span>New Chat</span>
                  </button>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={geminiOnlineEnabled}
                    aria-label="Toggle Gemini Online mode"
                    onClick={onToggleGeminiOnline}
                    className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/60 ${
                      geminiOnlineEnabled ? 'bg-sky-500' : 'bg-slate-700'
                    }`}
                  >
                    <span
                      className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
                        geminiOnlineEnabled ? 'translate-x-[18px]' : 'translate-x-[3px]'
                      }`}
                    />
                  </button>
                </div>
              </div>
              <p className="text-[10.5px] leading-relaxed text-slate-400">
                {geminiOnlineEnabled
                  ? 'Full AI answers online; previous chats always stay saved.'
                  : 'Running locally offline with saved chats, notes & tools.'}
              </p>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <>
      {!forceMobileDrawer && (
        <aside
          className={`hidden md:block shrink-0 h-full transition-[width] duration-200 ease-out ${
            collapsed ? 'w-[68px]' : 'w-[272px]'
          }`}
        >
          {renderContent(false)}
        </aside>
      )}

      {mobileOpen && (
        <div
          className={`${
            forceMobileDrawer ? 'absolute' : 'fixed md:hidden'
          } inset-0 z-50 flex`}
        >
          <button
            type="button"
            aria-label="Close menu backdrop"
            onClick={onCloseMobile}
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
          />
          <div className="relative z-10 h-full w-[280px] max-w-[85%]">
            {renderContent(true)}
          </div>
        </div>
      )}
    </>
  );
};

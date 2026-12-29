import React from 'react';
import {
  ArrowRight,
  AudioLines,
  Camera,
  CheckSquare,
  FileDown,
  FileText,
  ImagePlus,
  Languages,
  ListChecks,
  Menu,
  MessageSquare,
  Mic,
  Radio,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Youtube,
} from 'lucide-react';
import { NavSection } from '../types/assistant';

interface FeaturesViewProps {
  onNavigate: (section: NavSection) => void;
  onOpenMobileMenu: () => void;
}

interface FeatureItem {
  number: number;
  title: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  target?: NavSection;
  badge: string;
}

const FEATURES: FeatureItem[] = [
  {
    number: 1,
    title: 'Strict Roman Urdu & Multilingual Chat',
    description:
      'Urdu ya Roman Urdu mein baat karein to OFF.Ai hamesha clear aur natural Roman Urdu mein jawab deta hai — bina sawaal repeat kiye. Pashto aur English bhi fluent supported hain.',
    icon: MessageSquare,
    target: 'chat',
    badge: 'Online + Offline',
  },
  {
    number: 2,
    title: 'Wake Word Voice Mode ("Hi Mister")',
    description:
      'Real-time voice listening toggle on karke "Hi Mister" bol kar hands-free commands bhejein, ya direct mic tap karke foran baat karein.',
    icon: Radio,
    target: 'chat',
    badge: 'Live Browser Voice',
  },
  {
    number: 3,
    title: 'JazzCash & EasyPaisa Payment Detector',
    description:
      'Kisi bhi JazzCash, EasyPaisa, SadaPay ya bank transfer screenshot ko upload ya capture karke fake/edited signs, TID format, fonts, aur alignment check karein.',
    icon: ShieldCheck,
    target: 'payment-check',
    badge: 'Online Vision',
  },
  {
    number: 4,
    title: 'Face-Preserving 4K Image Enhancer',
    description:
      'Edge-aware skin smoothing, eye & edge clarity boost, aur interactive Before/After slider ke saath photos ko 4K tak upscale karein — direct gallery save ke saath.',
    icon: ImagePlus,
    target: 'enhancer',
    badge: '100% Offline',
  },
  {
    number: 5,
    title: 'Multi-Chat History & Persistent Archives',
    description:
      'Unlimited new chats banayein — har pichli conversation automatically title hokar device par save rehti hai aur sessions ke darmiyan mehfooz rehti hai.',
    icon: ListChecks,
    target: 'chat',
    badge: '100% Offline',
  },
  {
    number: 6,
    title: 'Voice Notes & Audio Save',
    description:
      'Urdu, Pashto, Roman Urdu, ya English mein audio record karein, device par download karein, Gemini se transcribe karein, aur notes offline save rakhein.',
    icon: AudioLines,
    target: 'voice-notes',
    badge: 'Online + Offline',
  },
  {
    number: 7,
    title: 'PDF & DOCX Direct Export',
    description:
      'Transcribed voice notes, Smart Notes, translations, ya chat answers ko one-tap editable DOCX aur crisp PDF files mein export karke phone ya laptop par save karein.',
    icon: FileDown,
    target: 'notes',
    badge: '100% Offline',
  },
  {
    number: 8,
    title: 'English ↔ Urdu Translation & Topic Writer',
    description:
      'Built-in phrasebook se offline translate karein, ya online hokar full translation aur structured English topics (Title, Intro, Key Points, Conclusion) likhwayein.',
    icon: Languages,
    target: 'voice-notes',
    badge: 'Online + Offline',
  },
  {
    number: 9,
    title: 'Live YouTube Search & Inline Player',
    description:
      'Chat mein seedha YouTube search karein aur real video cards payein — app chhore baghair inline player mein watch karein.',
    icon: Youtube,
    target: 'chat',
    badge: 'Online',
  },
  {
    number: 10,
    title: 'Multi-Photo Upload (Up to 20) & Camera',
    description:
      'Ek message mein 20 photos upload ya camera se capture karke complete analysis, text reading, aur problem solving hasil karein.',
    icon: Camera,
    target: 'chat',
    badge: 'Online',
  },
  {
    number: 11,
    title: 'Smart Notes with Auto-Tagging',
    description:
      'Notes ko automatically Work, Study, Personal, ya Health categories mein organize karein, quick local summary banayein, aur PDF/DOCX export karein.',
    icon: FileText,
    target: 'notes',
    badge: '100% Offline',
  },
  {
    number: 12,
    title: 'Tasks & Reminders Manager',
    description:
      'High, Medium, ya Low priority tasks, due dates, aur filters ke saath daily kaam manage karein — chat commands se bhi.',
    icon: CheckSquare,
    target: 'tasks',
    badge: '100% Offline',
  },
  {
    number: 13,
    title: 'Coding & Teacher Mode (Dev-C++ & VS Code)',
    description:
      'Clean bug-free Dev-C++ aur VS Code code ke saath step-by-step teacher explanations aur ASCII diagrams.',
    icon: Sparkles,
    target: 'chat',
    badge: 'Online + Offline',
  },
  {
    number: 14,
    title: 'Offline Speech & Local Accounts',
    description:
      'Browser TTS fallback, low-latency offline solver, aur salted email Sign In / Log In accounts jo device par yaad rehte hain.',
    icon: UserCheck,
    target: 'settings',
    badge: '100% Offline',
  },
  {
    number: 15,
    title: 'Natural Spoken Replies',
    description:
      'Neural online voice aur automatic offline device-voice fallback taake Urdu, Pashto, Roman Urdu, aur English saaf sunai dein.',
    icon: Mic,
    target: 'settings',
    badge: 'Online + Offline',
  },
];

export const FeaturesView: React.FC<FeaturesViewProps> = ({
  onNavigate,
  onOpenMobileMenu,
}) => {
  return (
    <div className="flex h-full min-h-0 flex-col luma-ambient overflow-hidden">
      <header className="flex h-16 shrink-0 items-center justify-between border-b border-sky-200/12 px-4 sm:px-6 bg-[#060f22]/75 backdrop-blur-md">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="md:hidden flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-200 hover:bg-sky-900/40"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="min-w-0">
            <h1 className="text-[15px] font-semibold tracking-tight text-white truncate">
              Features
            </h1>
            <p className="text-xs text-sky-200/75 truncate">
              Everything OFF.Ai can do — online &amp; offline
            </p>
          </div>
        </div>
        <span className="hidden sm:inline-flex items-center rounded-lg bg-sky-400/18 px-2.5 py-1 font-mono text-xs text-sky-100 ring-1 ring-sky-300/30">
          {FEATURES.length} active features
        </span>
      </header>

      <div className="flex-1 min-h-0 overflow-y-auto px-4 py-6 sm:px-6">
        <div className="mx-auto max-w-4xl space-y-6 pb-8">
          <div className="rounded-2xl bg-[#0a1730]/88 p-5 sm:p-6 ring-1 ring-sky-200/18 backdrop-blur-sm">
            <h2 className="luma-spark-text text-2xl sm:text-3xl font-semibold tracking-tight">
              OFF.Ai — AI Digital Assistant
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-sky-50/85">
              AI Digital Assistant. Strict Roman Urdu
              responses, JazzCash / EasyPaisa payment screenshot verification, Face-Preserving 4K
              image enhancement, wake-word voice mode, Smart Notes, and persistent chat history.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
            {FEATURES.map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.number}
                  className="group flex flex-col justify-between rounded-2xl bg-[#0a1730]/85 p-4 ring-1 ring-sky-200/14 transition-colors hover:bg-[#0e2040] hover:ring-sky-300/35 backdrop-blur-sm"
                >
                  <div className="flex items-start gap-3.5">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-400/18 text-sky-200 ring-1 ring-sky-300/30">
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className="text-sm font-semibold leading-snug text-white">
                        {feat.number}. {feat.title}
                      </h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-sky-100/70">
                        {feat.description}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between pt-2 border-t border-sky-200/10">
                    <span className="font-mono text-[10.5px] font-medium text-sky-200/90">
                      {feat.badge}
                    </span>
                    {feat.target && (
                      <button
                        type="button"
                        onClick={() => onNavigate(feat.target!)}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-100 hover:text-white transition-colors"
                      >
                        <span>Open</span>
                        <ArrowRight className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

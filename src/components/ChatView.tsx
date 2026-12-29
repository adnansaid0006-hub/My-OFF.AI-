import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  ArrowUp,
  AudioLines,
  Camera,
  Check,
  Copy,
  ExternalLink,
  FileDown,
  FileText,
  ImagePlus,
  Languages,
  LayoutList,
  Loader2,
  Menu,
  Mic,
  MicOff,
  Play,
  Plus,
  Radio,
  ShieldCheck,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
  WifiOff,
  X,
  Youtube,
} from 'lucide-react';
import { ChatMessage, GeminiTtsVoice, NavSection, VoiceMood } from '../types/assistant';
import { exportAsDocx, exportAsPdf } from '../utils/docExport';
import {
  requestMicrophonePermission,
  speakTextSmart,
  stopSpeaking,
} from '../utils/speech';
import { CameraModal } from './CameraModal';
import { CvBuilderCard } from './CvBuilderCard';
import { LiveReplyResult, LiveVoiceOverlay } from './LiveVoiceOverlay';
import { LumaMark } from './Sidebar';

const MAX_ATTACHED_IMAGES = 20;

interface ChatViewProps {
  messages: ChatMessage[];
  isThinking: boolean;
  geminiOnlineEnabled: boolean;
  onToggleGeminiOnline: () => void;
  voiceLang: string;
  onChangeVoiceLang?: (lang: string) => void;
  autoSpeak: boolean;
  ttsVoice: GeminiTtsVoice;
  voiceMood?: VoiceMood;
  voiceName: string;
  voiceRate: number;
  onToggleAutoSpeak: () => void;
  isBrowserOnline: boolean;
  onSendMessage: (
    text: string,
    imageDataUrls?: string[],
    options?: { suppressAutoSpeak?: boolean }
  ) => Promise<LiveReplyResult | null> | void;
  onNewChat: () => void;
  onClearChat: () => void;
  onNavigate: (section: NavSection) => void;
  onOpenMobileMenu: () => void;
  chatTitle?: string;
  mobileFrame?: boolean;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

async function compressImageFile(file: File, maxDimension = 1024, quality = 0.78): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image file.'));
    reader.onload = () => {
      const dataUrl = String(reader.result ?? '');
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
        const targetW = Math.max(1, Math.round(img.width * scale));
        const targetH = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, targetW, targetH);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}


function renderInlineFormatting(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-slate-50">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="rounded bg-slate-800/90 px-1.5 py-0.5 font-mono text-[13px] text-teal-200"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function FormattedMessageText({ text }: { text: string }) {
  const lines = text.split(/\r?\n/);
  const hasRtl = /[\u0600-\u06FF]/.test(text);
  return (
    <div
      dir={hasRtl ? 'auto' : 'ltr'}
      className="space-y-1.5 text-[14.5px] leading-relaxed text-slate-200"
    >
      {lines.map((line, i) => {
        const trimmed = line.trim();
        if (!trimmed) {
          return <div key={i} className="h-1.5" />;
        }
        if (trimmed.startsWith('• ') || trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
          return (
            <div key={i} className="flex items-start gap-2.5 pl-1">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-teal-400/80" />
              <span className="flex-1">{renderInlineFormatting(trimmed.slice(2))}</span>
            </div>
          );
        }
        return <p key={i}>{renderInlineFormatting(line)}</p>;
      })}
    </div>
  );
}

function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export const ChatView: React.FC<ChatViewProps> = ({
  messages,
  isThinking,
  geminiOnlineEnabled,
  onToggleGeminiOnline,
  voiceLang,
  onChangeVoiceLang,
  autoSpeak,
  ttsVoice,
  voiceMood = 'natural',
  voiceName,
  voiceRate,
  onToggleAutoSpeak,
  isBrowserOnline,
  onSendMessage,
  onNewChat,
  onClearChat,
  onNavigate,
  onOpenMobileMenu,
  chatTitle,
  mobileFrame = false,
}) => {
  const [input, setInput] = useState('');
  const [attachedImages, setAttachedImages] = useState<string[]>([]);
  const [isLoadingImages, setIsLoadingImages] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [liveVoiceOpen, setLiveVoiceOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [playingVideoKey, setPlayingVideoKey] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [wakeWordActive, setWakeWordActive] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const wakeRecognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const wakeActiveRef = useRef(false);
  wakeActiveRef.current = wakeWordActive;
  const voiceBaseTextRef = useRef('');
  const onSendMessageRef = useRef(onSendMessage);
  onSendMessageRef.current = onSendMessage;

  const speechSupported = Boolean(getSpeechRecognitionCtor());

  // Subtle wake-word chime via Web Audio API
  const playWakeChime = () => {
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(660, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(980, ctx.currentTime + 0.14);
      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.28);
    } catch {
      // Ignore audio chime failure
    }
  };

  // Scroll only the inner message container downward (never scrolls the parent page upward).
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container || messages.length === 0) return;
    requestAnimationFrame(() => {
      container.scrollTo({
        top: container.scrollHeight,
        behavior: 'smooth',
      });
    });
  }, [messages.length, isThinking]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [input]);

  // Cleanup recognition & speech on unmount
  useEffect(() => {
    return () => {
      wakeActiveRef.current = false;
      try {
        recognitionRef.current?.stop();
        wakeRecognitionRef.current?.stop();
      } catch {
        // Ignore teardown errors.
      }
      stopSpeaking();
    };
  }, []);

  // Real-time continuous Wake Word listener ("Hi Mister" / "Hey Mister") while app tab is open
  useEffect(() => {
    if (!wakeWordActive) {
      try {
        wakeRecognitionRef.current?.stop();
      } catch {
        // Ignore
      }
      wakeRecognitionRef.current = null;
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setVoiceError('Wake word ("Hi Mister") is browser ke liye supported nahi hai. Chrome ya Edge try karein.');
      setWakeWordActive(false);
      return;
    }

    let cancelled = false;
    const startLoop = async () => {
      const perm = await requestMicrophonePermission();
      if (!perm.ok || cancelled) {
        if (!perm.ok) {
          setVoiceError(perm.error ?? 'Microphone permission required for "Hi Mister" wake word.');
        }
        setWakeWordActive(false);
        return;
      }

      const rec = new Ctor();
      rec.lang = voiceLang || 'en-US';
      rec.continuous = true;
      rec.interimResults = true;

      let lastSentAt = 0;

      rec.onresult = (event) => {
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const res = event.results[i];
          if (!res.isFinal) continue;
          const phrase = (res[0]?.transcript ?? '').trim();
          const wakeMatch = phrase.match(/(?:hi|hey|hello)\s+(?:mister|mr\.?|master)\b[,.\s]*(.*)/i);
          if (!wakeMatch) continue;
          const now = Date.now();
          if (now - lastSentAt < 2500) continue;
          lastSentAt = now;
          playWakeChime();
          const command = (wakeMatch[1] ?? '').trim();
          if (command.length > 1) {
            onSendMessageRef.current(command);
          } else {
            void speakTextSmart('جی، میں سن رہا ہوں! بولو کیا کام ہے؟', {
              lang: 'ur-PK',
              ttsVoice,
              voiceMood,
              voiceName,
              rate: voiceRate,
              useOnlineTts: geminiOnlineEnabled && isBrowserOnline,
            });
          }
        }
      };

      rec.onerror = (event) => {
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setVoiceError('Microphone permission denied — "Hi Mister" band kar diya gaya.');
          setWakeWordActive(false);
        }
      };

      rec.onend = () => {
        if (wakeActiveRef.current && !cancelled) {
          setTimeout(() => {
            if (!wakeActiveRef.current || cancelled) return;
            try {
              rec.start();
            } catch {
              // Ignore rapid restart error
            }
          }, 350);
        }
      };

      wakeRecognitionRef.current = rec;
      try {
        rec.start();
      } catch {
        setWakeWordActive(false);
      }
    };

    void startLoop();
    return () => {
      cancelled = true;
      try {
        wakeRecognitionRef.current?.stop();
      } catch {
        // Ignore
      }
      wakeRecognitionRef.current = null;
    };
  }, [wakeWordActive, voiceLang, ttsVoice, voiceMood, voiceName, voiceRate, geminiOnlineEnabled, isBrowserOnline]);

  const handleFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;

    const remainingSlots = MAX_ATTACHED_IMAGES - attachedImages.length;
    if (remainingSlots <= 0) {
      setVoiceError(`You can attach up to ${MAX_ATTACHED_IMAGES} photos per message.`);
      return;
    }

    const toProcess = files.slice(0, remainingSlots);
    if (files.length > remainingSlots) {
      setVoiceError(
        `Maximum ${MAX_ATTACHED_IMAGES} photos allowed. Only the first ${remainingSlots} were added.`
      );
    } else {
      setVoiceError(null);
    }

    setIsLoadingImages(true);
    try {
      const compressed: string[] = [];
      for (const file of toProcess) {
        if (!file.type.startsWith('image/')) continue;
        try {
          const url = await compressImageFile(file);
          compressed.push(url);
        } catch {
          // Skip unreadable image file.
        }
      }
      if (compressed.length > 0) {
        setAttachedImages((prev) => [...prev, ...compressed].slice(0, MAX_ATTACHED_IMAGES));
      }
    } finally {
      setIsLoadingImages(false);
    }
  };

  const handleCameraCapture = (dataUrl: string) => {
    setAttachedImages((prev) => {
      if (prev.length >= MAX_ATTACHED_IMAGES) {
        setVoiceError(`Maximum ${MAX_ATTACHED_IMAGES} photos allowed per message.`);
        return prev;
      }
      return [...prev, dataUrl];
    });
  };

  const handleRemoveImage = (index: number) => {
    setAttachedImages((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = input.trim();
    if ((!trimmed && attachedImages.length === 0) || isThinking) return;
    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
    }
    const imagesToSend = attachedImages.length > 0 ? [...attachedImages] : undefined;
    setInput('');
    setAttachedImages([]);
    setVoiceError(null);
    onSendMessage(trimmed, imagesToSend);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleToggleVoice = async () => {
    setVoiceError(null);
    stopSpeaking();
    setSpeakingId(null);

    if (isListening) {
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore.
      }
      setIsListening(false);
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setVoiceError(
        'Live voice input is not supported in this browser. Try Chrome, Edge, or use the Voice Notes tab.'
      );
      return;
    }

    // Explicitly request microphone access directly on tap (no wake word required).
    const perm = await requestMicrophonePermission();
    if (!perm.ok) {
      setVoiceError(perm.error ?? 'Microphone permission is required for live voice input.');
      return;
    }

    try {
      const recognition = new Ctor();
      recognition.lang = voiceLang?.toLowerCase().startsWith('hi') ? 'ur-PK' : voiceLang || 'ur-PK';
      recognition.continuous = false;
      recognition.interimResults = true;
      voiceBaseTextRef.current = input.trim();

      let finalCaptured = '';

      recognition.onresult = (event) => {
        let transcript = '';
        let hasFinal = false;
        for (let i = 0; i < event.results.length; i++) {
          transcript += event.results[i][0]?.transcript ?? '';
          if (event.results[i].isFinal) hasFinal = true;
        }
        const cleanedTranscript = transcript.replace(/[\u0900-\u097F]+/g, '');
        const prefix = voiceBaseTextRef.current;
        const combined = prefix
          ? `${prefix} ${cleanedTranscript}`.trim()
          : cleanedTranscript.trim();
        setInput(combined);
        if (hasFinal) {
          finalCaptured = combined;
        }
      };

      recognition.onerror = (event) => {
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setVoiceError('Microphone permission was denied. Allow mic access in your browser.');
        } else if (event.error === 'no-speech') {
          setVoiceError('No speech detected. Tap the mic and speak clearly.');
        } else if (event.error !== 'aborted') {
          setVoiceError(
            'Voice capture stopped unexpectedly. For Pashto or long Urdu audio, try the Voice Notes tab.'
          );
        }
        setIsListening(false);
      };

      recognition.onend = () => {
        setIsListening(false);
        if (!voiceBaseTextRef.current && finalCaptured.trim().length > 1) {
          setInput('');
          onSendMessageRef.current(finalCaptured.trim());
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
      setIsListening(true);
    } catch {
      setVoiceError('Unable to start voice recognition right now.');
      setIsListening(false);
    }
  };

  const handleCopy = async (msg: ChatMessage) => {
    try {
      await navigator.clipboard.writeText(msg.text);
      setCopiedId(msg.id);
      setTimeout(() => setCopiedId((prev) => (prev === msg.id ? null : prev)), 1500);
    } catch {
      // Clipboard API unavailable.
    }
  };

  const handleSpeakMessage = async (msg: ChatMessage) => {
    if (speakingId === msg.id) {
      stopSpeaking();
      setSpeakingId(null);
      return;
    }
    setSpeakingId(msg.id);
    const started = await speakTextSmart(msg.speechText || msg.text, {
      lang: msg.speechText ? 'ur-PK' : voiceLang,
      ttsVoice,
      voiceMood,
      voiceName,
      rate: voiceRate,
      useOnlineTts: geminiOnlineEnabled && isBrowserOnline,
      onEnd: () => setSpeakingId((prev) => (prev === msg.id ? null : prev)),
    });
    if (!started) {
      setSpeakingId(null);
      setVoiceError('Spoken voice output is not available right now.');
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-col luma-ambient overflow-hidden">
      {/* Top header */}
      <header className="flex min-h-16 shrink-0 items-center justify-between border-b border-sky-200/12 px-3 pt-[env(safe-area-inset-top)] sm:px-6 bg-[#060f22]/80 backdrop-blur-md">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className={`${
              mobileFrame ? 'flex' : 'md:hidden flex'
            } h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-300 hover:bg-sky-950/60`}
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="min-w-0">
            <h1 dir="auto" className="text-[15px] font-semibold tracking-tight text-slate-100 truncate">
              {chatTitle && chatTitle !== 'New Chat' ? chatTitle : 'OFF.Ai Chat'}
            </h1>
            <p className="text-xs text-sky-300/75 truncate">
              {geminiOnlineEnabled
                ? isBrowserOnline
                  ? 'AI Digital Assistant · Urdu, Pashto, Roman Urdu, English'
                  : 'Offline · Chat, translate, math, notes & PDF/DOCX ready'
                : 'Offline Mode · Chat, translate, math, notes & PDF/DOCX ready'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Quick New Chat button (keeps old chat saved!) */}
          <button
            type="button"
            onClick={onNewChat}
            title="Start a new chat (previous chat stays saved)"
            aria-label="New chat"
            className="inline-flex items-center gap-1 rounded-lg bg-sky-500/15 px-2.5 py-1.5 text-xs font-medium text-sky-200 ring-1 ring-sky-400/35 hover:bg-sky-500/25 transition-colors"
          >
            <Plus className="h-3.5 w-3.5" />
            <span className="hidden lg:inline">New Chat</span>
          </button>

          {/* Wake Word ("Hi Mister") real-time toggle */}
          <button
            type="button"
            onClick={() => {
              setVoiceError(null);
              if (isListening) {
                try {
                  recognitionRef.current?.stop();
                } catch {
                  // Ignore
                }
                setIsListening(false);
              }
              setWakeWordActive((prev) => !prev);
            }}
            title='Wake Word "Hi Mister" — works live while app is open (locked-screen requires native APK service)'
            aria-label="Toggle Hi Mister wake word"
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-all ring-1 ${
              wakeWordActive
                ? 'animate-voice-ring bg-sky-400/25 text-white ring-sky-200/60'
                : 'bg-[#0a1730] text-slate-300 ring-sky-200/15 hover:bg-sky-900/45 hover:text-white'
            }`}
          >
            <Radio className={`h-3.5 w-3.5 ${wakeWordActive ? 'text-sky-200' : 'text-sky-300/80'}`} />
            <span className="hidden lg:inline">{wakeWordActive ? '"Hi Mister" ON' : 'Hi Mister'}</span>
          </button>

          {/* Quick shortcut to Voice Notes translator */}
          <button
            type="button"
            onClick={() => onNavigate('voice-notes')}
            title="Voice Notes (Translate Urdu/Pashto to English Topic)"
            aria-label="Open Voice Notes"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0a1730] px-2.5 py-1.5 text-xs font-medium text-slate-300 ring-1 ring-sky-200/15 hover:bg-sky-900/45 hover:text-white transition-colors"
          >
            <AudioLines className="h-3.5 w-3.5 text-sky-300" />
            <span className="hidden xl:inline">Voice Note</span>
          </button>

          {/* Voice Reply Mute / Unmute */}
          <button
            type="button"
            onClick={() => {
              if (autoSpeak) stopSpeaking();
              onToggleAutoSpeak();
            }}
            title={autoSpeak ? 'Mute automatic voice replies' : 'Turn on automatic voice replies'}
            aria-label={autoSpeak ? 'Mute voice replies' : 'Enable voice replies'}
            className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors ring-1 ${
              autoSpeak
                ? 'bg-sky-500/15 text-sky-200 ring-sky-400/30 hover:bg-sky-500/20'
                : 'bg-slate-900/90 text-slate-400 ring-slate-700/80 hover:text-slate-200'
            }`}
          >
            {autoSpeak ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>

          {/* Gemini Online / Offline Toggle */}
          <button
            type="button"
            onClick={onToggleGeminiOnline}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ring-1 ${
              geminiOnlineEnabled
                ? 'bg-teal-500/15 text-teal-200 ring-teal-400/35 hover:bg-teal-500/20'
                : 'bg-slate-900/90 text-slate-300 ring-slate-700/80 hover:bg-slate-800/80'
            }`}
          >
            {geminiOnlineEnabled ? (
              <Sparkles className="h-3.5 w-3.5 text-teal-300" />
            ) : (
              <WifiOff className="h-3.5 w-3.5 text-slate-400" />
            )}
            <span className={mobileFrame ? 'hidden' : 'hidden sm:inline'}>
              {geminiOnlineEnabled ? 'Gemini Online' : 'Offline Mode'}
            </span>
          </button>

          {messages.length > 0 &&
            (confirmClear ? (
              <div className="flex items-center gap-1.5 rounded-lg bg-slate-900/90 px-2 py-1 ring-1 ring-rose-500/40">
                <span className="text-xs text-slate-300">Clear?</span>
                <button
                  type="button"
                  onClick={() => {
                    stopSpeaking();
                    setPlayingVideoKey(null);
                    onClearChat();
                    setConfirmClear(false);
                  }}
                  className="rounded px-2 py-0.5 text-xs font-medium text-rose-300 hover:bg-rose-500/20"
                >
                  Yes
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="rounded px-1.5 py-0.5 text-xs text-slate-400 hover:text-slate-200"
                >
                  No
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                title="Clear chat history"
                aria-label="Clear chat history"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800/70 hover:text-slate-100 transition-colors"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            ))}
        </div>
      </header>

      {/* Scrollable conversation area */}
      <div
        ref={scrollContainerRef}
        className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 sm:px-6"
      >
        {messages.length === 0 ? (
          <div className="mx-auto flex min-h-full max-w-3xl flex-col items-center justify-center py-10">
            <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-500/20 via-slate-900 to-sky-500/20 ring-1 ring-teal-400/25 shadow-[0_0_32px_-8px_rgba(45,212,191,0.4)]">
              <LumaMark className="h-6 w-6" />
            </div>
            <h2 className="luma-spark-text text-center text-3xl sm:text-4xl font-semibold tracking-tight">
              Salam, I&apos;m OFF.Ai
            </h2>
            <p className="mt-3 max-w-lg text-center text-sm leading-relaxed text-slate-300/85">
              Your <strong className="text-sky-200">AI Digital Assistant</strong>.
            </p>

            <div className="mt-8 flex justify-center">
              <button
                type="button"
                onClick={() => onNavigate('voice-notes')}
                className="group inline-flex items-center gap-2.5 rounded-2xl bg-[#0a1730]/90 px-6 py-3.5 text-sm font-semibold text-slate-100 ring-1 ring-sky-300/30 transition-all hover:bg-[#102347] hover:ring-sky-300/60"
              >
                <Languages className="h-4 w-4 shrink-0 text-sky-300 group-hover:text-sky-200 transition-colors" />
                <span>Translator</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="mx-auto max-w-3xl space-y-6 py-6">
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              const isError = msg.source === 'error';

              if (isUser) {
                const imgs =
                  msg.imageDataUrls && msg.imageDataUrls.length > 0
                    ? msg.imageDataUrls
                    : msg.imageDataUrl
                      ? [msg.imageDataUrl]
                      : [];
                return (
                  <div key={msg.id} className="animate-fade-up flex justify-end">
                    <div className="max-w-[90%] sm:max-w-[82%] text-right">
                      <div className="user-msg-plain px-1 py-0.5 text-[15px] leading-relaxed space-y-2">
                        {imgs.length > 0 && (
                          <div
                            className={`grid gap-1.5 ${
                              imgs.length === 1
                                ? 'grid-cols-1'
                                : imgs.length === 2
                                  ? 'grid-cols-2'
                                  : 'grid-cols-3 sm:grid-cols-4'
                            }`}
                          >
                            {imgs.map((src, idx) => (
                              <img
                                key={`${msg.id}-img-${idx}`}
                                src={src}
                                alt={`Attached photo ${idx + 1}`}
                                className={`w-full rounded-xl object-cover ring-1 ring-slate-700/35 ${
                                  imgs.length === 1 ? 'max-h-60' : 'h-20 sm:h-24'
                                }`}
                              />
                            ))}
                          </div>
                        )}
                        {imgs.length > 1 && (
                          <div className="text-[11px] font-mono tabular-nums text-sky-200">
                            {imgs.length} photos attached
                          </div>
                        )}
                        {msg.text && (
                          <p dir="auto" className="whitespace-pre-wrap break-words font-medium">
                            {msg.text}
                          </p>
                        )}
                      </div>
                      <div className="mt-0.5 text-right font-mono text-[10.5px] tabular-nums text-slate-500 px-1">
                        {formatTime(msg.createdAt)}
                      </div>
                    </div>
                  </div>
                );
              }

              return (
                <div key={msg.id} className="animate-fade-up flex items-start gap-3.5">
                  <div
                    className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ring-1 ${
                      isError
                        ? 'bg-rose-500/12 text-rose-300 ring-rose-400/30'
                        : 'bg-teal-500/12 text-teal-300 ring-teal-400/25'
                    }`}
                  >
                    {isError ? (
                      <AlertCircle className="h-4 w-4" />
                    ) : (
                      <LumaMark className="h-3.5 w-3.5" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    {isError ? (
                      <div
                        dir="auto"
                        className="rounded-xl bg-rose-500/10 px-4 py-3 text-sm leading-relaxed text-rose-200 ring-1 ring-rose-500/25"
                      >
                        {msg.text}
                      </div>
                    ) : (
                      <FormattedMessageText text={msg.text} />
                    )}

                    {/* Live YouTube Results Grid + Inline Player */}
                    {msg.youtubeVideos && msg.youtubeVideos.length > 0 && (
                      <div className="mt-3.5 space-y-2.5">
                        <div className="flex items-center gap-2 text-xs font-medium text-slate-300">
                          <Youtube className="h-4 w-4 text-rose-400" />
                          <span>
                            YouTube Results{msg.youtubeQuery ? ` for “${msg.youtubeQuery}”` : ''}
                          </span>
                        </div>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          {msg.youtubeVideos.map((video) => {
                            const key = `${msg.id}:${video.id}`;
                            const isPlaying = playingVideoKey === key;
                            return (
                              <div
                                key={video.id}
                                className="overflow-hidden rounded-xl bg-[#0d131c] ring-1 ring-slate-800/90 transition-colors hover:ring-teal-400/30 flex flex-col"
                              >
                                {isPlaying ? (
                                  <div className="relative aspect-video w-full bg-black">
                                    <iframe
                                      src={`https://www.youtube-nocookie.com/embed/${video.id}?autoplay=1&rel=0`}
                                      title={video.title}
                                      className="h-full w-full"
                                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                                      allowFullScreen
                                    />
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setPlayingVideoKey(key)}
                                    className="group relative aspect-video w-full overflow-hidden bg-slate-900 text-left"
                                  >
                                    <img
                                      src={video.thumbnail}
                                      alt={video.title}
                                      loading="lazy"
                                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                                    />
                                    <div className="absolute inset-0 flex items-center justify-center bg-black/25 transition-colors group-hover:bg-black/40">
                                      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-rose-500/90 text-white shadow-lg transition-transform group-hover:scale-110">
                                        <Play className="h-5 w-5 fill-current ml-0.5" />
                                      </span>
                                    </div>
                                    {video.duration && (
                                      <span className="absolute bottom-2 right-2 rounded bg-black/80 px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-100">
                                        {video.duration}
                                      </span>
                                    )}
                                  </button>
                                )}

                                <div className="flex flex-1 flex-col justify-between p-3 gap-2">
                                  <div>
                                    <div
                                      dir="auto"
                                      className="line-clamp-2 text-[13px] font-medium leading-snug text-slate-100"
                                    >
                                      {video.title}
                                    </div>
                                    <div className="mt-1 flex flex-wrap items-center gap-x-2 text-[11px] text-slate-400">
                                      <span className="truncate">{video.channel}</span>
                                      {video.views && <span>· {video.views}</span>}
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-2 pt-1">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setPlayingVideoKey(isPlaying ? null : key)
                                      }
                                      className="inline-flex items-center gap-1 rounded-lg bg-teal-500/15 px-2.5 py-1 text-[11px] font-medium text-teal-200 ring-1 ring-teal-400/25 hover:bg-teal-500/25 transition-colors"
                                    >
                                      {isPlaying ? (
                                        <>
                                          <X className="h-3 w-3" />
                                          <span>Close Player</span>
                                        </>
                                      ) : (
                                        <>
                                          <Play className="h-3 w-3 fill-current" />
                                          <span>Watch</span>
                                        </>
                                      )}
                                    </button>
                                    <a
                                      href={video.url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 rounded-lg bg-slate-800/80 px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:bg-slate-700 hover:text-white transition-colors"
                                    >
                                      <ExternalLink className="h-3 w-3" />
                                      <span>YouTube</span>
                                    </a>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Action buttons */}
                    {(msg.externalUrl || msg.actionTarget) && (
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        {msg.externalUrl && (
                          <a
                            href={msg.externalUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-br from-teal-400 to-sky-400 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:brightness-110 transition-all"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            <span>{msg.externalLabel || 'Open Link'}</span>
                          </a>
                        )}
                        {msg.actionTarget === 'camera' && (
                          <button
                            type="button"
                            onClick={() => setCameraOpen(true)}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-teal-500/15 px-3.5 py-2 text-xs font-medium text-teal-200 ring-1 ring-teal-400/30 hover:bg-teal-500/22 transition-colors"
                          >
                            <Camera className="h-3.5 w-3.5" />
                            <span>{msg.actionLabel || 'Open Camera'}</span>
                          </button>
                        )}
                        {(msg.actionTarget === 'notes' ||
                          msg.actionTarget === 'tasks' ||
                          msg.actionTarget === 'voice-notes' ||
                          msg.actionTarget === 'features' ||
                          msg.actionTarget === 'enhancer' ||
                          msg.actionTarget === 'payment-check') &&
                          msg.actionLabel &&
                          (() => {
                            const target: NavSection = msg.actionTarget;
                            return (
                              <button
                                type="button"
                                onClick={() => onNavigate(target)}
                                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0e1c33] px-3 py-1.5 text-xs font-medium text-sky-200 ring-1 ring-sky-300/30 hover:bg-sky-900/50 transition-colors"
                              >
                                {target === 'notes' ? (
                                  <FileText className="h-3.5 w-3.5" />
                                ) : target === 'voice-notes' ? (
                                  <AudioLines className="h-3.5 w-3.5" />
                                ) : target === 'features' ? (
                                  <LayoutList className="h-3.5 w-3.5" />
                                ) : target === 'payment-check' ? (
                                  <ShieldCheck className="h-3.5 w-3.5" />
                                ) : target === 'enhancer' ? (
                                  <ImagePlus className="h-3.5 w-3.5" />
                                ) : (
                                  <ArrowRight className="h-3.5 w-3.5" />
                                )}
                                <span>{msg.actionLabel}</span>
                              </button>
                            );
                          })()}
                      </div>
                    )}

                    {/* On-demand generated Word (.docx) or PDF (.pdf) Document Card */}
                    {msg.docExport && (
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5 rounded-xl bg-[#0a1730]/90 px-3.5 py-2.5 ring-1 ring-sky-300/30">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                              msg.docExport.type === 'docx'
                                ? 'bg-indigo-500/20 text-indigo-300 ring-1 ring-indigo-400/30'
                                : 'bg-sky-500/20 text-sky-300 ring-1 ring-sky-400/30'
                            }`}
                          >
                            <FileText className="h-4 w-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="truncate text-xs font-semibold text-white">
                              {msg.docExport.title}
                            </div>
                            <div className="text-[10.5px] text-slate-400 uppercase tracking-wide">
                              {msg.docExport.type === 'docx' ? 'Microsoft Word (.docx)' : 'PDF Document (.pdf)'}
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            if (msg.docExport!.type === 'docx') {
                              void exportAsDocx(msg.docExport!.title, msg.docExport!.content);
                            } else {
                              exportAsPdf(msg.docExport!.title, msg.docExport!.content);
                            }
                          }}
                          className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold text-white transition-colors ${
                            msg.docExport.type === 'docx'
                              ? 'bg-indigo-600 hover:bg-indigo-500'
                              : 'bg-sky-600 hover:bg-sky-500'
                          }`}
                        >
                          <FileDown className="h-3.5 w-3.5" />
                          <span>
                            Download {msg.docExport.type === 'docx' ? 'Word' : 'PDF'}
                          </span>
                        </button>
                      </div>
                    )}

                    {/* Interactive Static CV Builder (rendered only when user requests a CV/Resume) */}
                    {msg.cvRequest && <CvBuilderCard initialData={msg.cvRequest.initialData} />}

                    <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                      <span className="font-mono tabular-nums">
                        {msg.source === 'gemini'
                          ? 'Gemini'
                          : msg.source === 'error'
                            ? 'Connection error'
                            : 'Local'}{' '}
                        · {formatTime(msg.createdAt)}
                      </span>

                      {!isError && (
                        <button
                          type="button"
                          onClick={() => handleSpeakMessage(msg)}
                          className="inline-flex items-center gap-1 text-slate-400 hover:text-sky-200 transition-colors"
                        >
                          {speakingId === msg.id ? (
                            <>
                              <VolumeX className="h-3 w-3 text-sky-300" />
                              <span>Stop</span>
                            </>
                          ) : (
                            <>
                              <Volume2 className="h-3 w-3" />
                              <span>Speak</span>
                            </>
                          )}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleCopy(msg)}
                        className="inline-flex items-center gap-1 text-slate-400 hover:text-slate-200 transition-colors"
                      >
                        {copiedId === msg.id ? (
                          <>
                            <Check className="h-3 w-3 text-sky-300" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>

                      {!isError && msg.text.length > 0 && (
                        <button
                          type="button"
                          onClick={() => exportAsPdf('OFF.Ai Reply', msg.text)}
                          className="inline-flex items-center gap-1 text-slate-400 hover:text-sky-200 transition-colors"
                          title="Save this message as PDF"
                        >
                          <FileDown className="h-3 w-3" />
                          <span>Save PDF</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}

            {isThinking && (
              <div className="animate-fade-up flex items-center gap-3.5">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-teal-500/12 ring-1 ring-teal-400/25">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-teal-300" />
                </div>
                <span className="text-sm text-slate-400">Thinking...</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bottom composer */}
      <div className="shrink-0 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 sm:px-6 sm:pb-5">
        <div className="mx-auto max-w-3xl">
          {voiceError && (
            <div className="mb-2 flex items-center justify-between gap-2 rounded-lg bg-amber-500/10 px-3 py-2 text-xs text-amber-200 ring-1 ring-amber-400/25">
              <span>{voiceError}</span>
              <button
                type="button"
                onClick={() => setVoiceError(null)}
                className="shrink-0 text-amber-300 hover:text-amber-100"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Multi-image preview strip (up to 20 photos) */}
          {(attachedImages.length > 0 || isLoadingImages) && (
            <div className="mb-2 rounded-xl bg-[#0d121a] p-2.5 ring-1 ring-teal-400/25">
              <div className="mb-2 flex items-center justify-between text-[11px]">
                <span className="font-medium text-teal-200 font-mono tabular-nums">
                  {attachedImages.length} / {MAX_ATTACHED_IMAGES} photos attached
                  {!geminiOnlineEnabled && ' · Turn on Gemini Online to analyze'}
                </span>
                <button
                  type="button"
                  onClick={() => setAttachedImages([])}
                  className="text-slate-400 hover:text-rose-300 transition-colors"
                >
                  Clear all
                </button>
              </div>
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {attachedImages.map((imgUrl, idx) => (
                  <div key={`att-${idx}`} className="relative shrink-0">
                    <img
                      src={imgUrl}
                      alt={`Attached preview ${idx + 1}`}
                      className="h-14 w-14 rounded-lg object-cover ring-1 ring-slate-700/80"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoveImage(idx)}
                      aria-label={`Remove photo ${idx + 1}`}
                      className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-slate-950 text-slate-200 ring-1 ring-slate-600 hover:bg-rose-500 hover:text-white"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
                {isLoadingImages && (
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-slate-800/70">
                    <Loader2 className="h-4 w-4 animate-spin text-teal-300" />
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Hidden multi-image file picker */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            onChange={handleFilesSelected}
            className="hidden"
          />

          <form
            onSubmit={handleSubmit}
            className="luma-composer-glow flex items-center gap-0.5 sm:gap-1 rounded-full bg-[#0a1730]/95 px-2 py-1 border border-sky-200/18 shadow-[0_8px_28px_-10px_rgba(0,0,0,0.45)] transition-all backdrop-blur-md"
          >
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title={`Attach up to ${MAX_ATTACHED_IMAGES} photos from gallery`}
              aria-label="Attach photos"
              className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-slate-300 hover:bg-sky-500/15 hover:text-sky-200 transition-colors"
            >
              <ImagePlus className="h-[15px] w-[15px]" />
              {attachedImages.length > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-sky-500 px-0.5 font-mono text-[8.5px] font-bold text-white">
                  {attachedImages.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setCameraOpen(true)}
              title="Take a photo with camera"
              aria-label="Open camera"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-slate-300 hover:bg-sky-500/15 hover:text-sky-200 transition-colors"
            >
              <Camera className="h-[15px] w-[15px]" />
            </button>

            <button
              type="button"
              onClick={handleToggleVoice}
              title={
                speechSupported
                  ? isListening
                    ? 'Stop voice input'
                    : 'Tap to talk directly (Urdu / Pashto / English)'
                  : 'Voice input unavailable in this browser'
              }
              aria-label={isListening ? 'Stop voice input' : 'Start voice input'}
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors ${
                isListening
                  ? 'animate-voice-ring bg-sky-500 text-white'
                  : 'text-slate-300 hover:bg-sky-500/15 hover:text-sky-200'
              }`}
            >
              {isListening ? (
                <MicOff className="h-[15px] w-[15px]" />
              ) : (
                <Mic className="h-[15px] w-[15px]" />
              )}
            </button>

            <textarea
              ref={textareaRef}
              dir="auto"
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={
                isListening
                  ? 'Listening... speak now'
                  : attachedImages.length > 0
                    ? `Ask about ${attachedImages.length} photo${attachedImages.length > 1 ? 's' : ''}...`
                    : 'Message OFF.Ai...'
              }
              className="max-h-28 min-h-[28px] flex-1 resize-none bg-transparent px-1.5 py-1 text-[14px] leading-snug text-slate-100 placeholder:text-slate-400/80 focus:outline-none"
            />

            <button
              type="submit"
              disabled={(!input.trim() && attachedImages.length === 0) || isThinking}
              aria-label="Send message"
              title="Send message"
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors ${
                (input.trim() || attachedImages.length > 0) && !isThinking
                  ? 'text-sky-300 hover:bg-sky-500/18 hover:text-white'
                  : 'text-slate-400/70 opacity-60'
              }`}
            >
              {isThinking ? (
                <Loader2 className="h-[15px] w-[15px] animate-spin" />
              ) : (
                <ArrowUp className="h-[16px] w-[16px] stroke-[2.2]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                if (isListening) {
                  try {
                    recognitionRef.current?.stop();
                  } catch {
                    // Ignore
                  }
                  setIsListening(false);
                }
                if (wakeWordActive) {
                  try {
                    wakeRecognitionRef.current?.stop();
                  } catch {
                    // Ignore
                  }
                  setWakeWordActive(false);
                }
                stopSpeaking();
                setLiveVoiceOpen(true);
              }}
              aria-label="Start live voice conversation"
              title="Live Voice Conversation"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-white via-sky-300 to-blue-500 text-slate-950 shadow-[0_0_16px_-4px_rgba(56,189,248,0.75)] ring-1 ring-white/50 hover:scale-105 active:scale-95 transition-all ml-0.5"
            >
              <AudioLines className="h-3.5 w-3.5 stroke-[2.4]" />
            </button>
          </form>
        </div>
      </div>

      <CameraModal
        open={cameraOpen}
        onClose={() => setCameraOpen(false)}
        onCapture={handleCameraCapture}
      />

      <LiveVoiceOverlay
        open={liveVoiceOpen}
        onClose={() => setLiveVoiceOpen(false)}
        voiceLang={voiceLang}
        onChangeVoiceLang={onChangeVoiceLang}
        ttsVoice={ttsVoice}
        voiceMood={voiceMood}
        voiceName={voiceName}
        voiceRate={voiceRate}
        geminiOnlineEnabled={geminiOnlineEnabled}
        isBrowserOnline={isBrowserOnline}
        onSendLiveMessage={async (spokenText) => {
          const res = await onSendMessage(spokenText, undefined, { suppressAutoSpeak: true });
          return res ?? null;
        }}
      />
    </div>
  );
};

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Mic, Pause, Play, Send, X } from 'lucide-react';
import { GeminiTtsVoice, VoiceMood } from '../types/assistant';
import {
  requestMicrophonePermission,
  speakTextSmart,
  stopSpeaking,
} from '../utils/speech';
import { RobotAvatarStage } from './RobotAvatarStage';

export interface LiveReplyResult {
  text: string;
  speechText?: string;
  source: 'local' | 'gemini' | 'error';
}

interface LiveVoiceOverlayProps {
  open: boolean;
  onClose: () => void;
  voiceLang: string;
  onChangeVoiceLang?: (lang: string) => void;
  ttsVoice: GeminiTtsVoice;
  voiceMood?: VoiceMood;
  voiceName: string;
  voiceRate: number;
  geminiOnlineEnabled: boolean;
  isBrowserOnline: boolean;
  onSendLiveMessage: (transcript: string) => Promise<LiveReplyResult | null>;
}

type LivePhase = 'starting' | 'listening' | 'thinking' | 'speaking' | 'paused' | 'error';

interface SpeechRecognitionAlt {
  transcript: string;
}

interface SpeechRecognitionRes {
  isFinal: boolean;
  [index: number]: SpeechRecognitionAlt;
}

interface SpeechRecognitionEvt {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionRes>;
}

interface SpeechRecognitionErrEvt {
  error: string;
}

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: SpeechRecognitionEvt) => void) | null;
  onerror: ((e: SpeechRecognitionErrEvt) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecCtor = new () => SpeechRecognitionInstance;

function getSpeechRecCtor(): SpeechRecCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecCtor;
    webkitSpeechRecognition?: SpeechRecCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export const LiveVoiceOverlay: React.FC<LiveVoiceOverlayProps> = ({
  open,
  onClose,
  voiceLang,
  onChangeVoiceLang,
  ttsVoice,
  voiceMood = 'natural',
  voiceName,
  voiceRate,
  geminiOnlineEnabled,
  isBrowserOnline,
  onSendLiveMessage,
}) => {
  const [phase, setPhase] = useState<LivePhase>('starting');
  const [transcript, setTranscript] = useState('');
  const [replyPreview, setReplyPreview] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [volume, setVolume] = useState(0);
  const [usingRecorderFallback, setUsingRecorderFallback] = useState(false);
  const [activeSpeakLang, setActiveSpeakLang] = useState<string>(voiceLang || 'ur-PK');

  const openRef = useRef(open);
  const phaseRef = useRef<LivePhase>('starting');
  const transcriptRef = useRef('');
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const silenceTimerRef = useRef<number | null>(null);
  const restartTimerRef = useRef<number | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const onSendRef = useRef(onSendLiveMessage);
  const settingsRef = useRef({
    voiceLang,
    ttsVoice,
    voiceMood,
    voiceName,
    voiceRate,
    geminiOnlineEnabled,
    isBrowserOnline,
  });

  useEffect(() => {
    openRef.current = open;
  }, [open]);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    transcriptRef.current = transcript;
  }, [transcript]);

  useEffect(() => {
    onSendRef.current = onSendLiveMessage;
  }, [onSendLiveMessage]);

  useEffect(() => {
    settingsRef.current = {
      voiceLang,
      ttsVoice,
      voiceMood,
      voiceName,
      voiceRate,
      geminiOnlineEnabled,
      isBrowserOnline,
    };
  }, [voiceLang, ttsVoice, voiceMood, voiceName, voiceRate, geminiOnlineEnabled, isBrowserOnline]);

  const clearTimers = useCallback(() => {
    if (silenceTimerRef.current) {
      window.clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    if (restartTimerRef.current) {
      window.clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
  }, []);

  const stopRecognition = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onresult = null;
        recognitionRef.current.onerror = null;
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors
      }
      recognitionRef.current = null;
    }
  }, []);

  const stopVolumeMeter = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => undefined);
      audioCtxRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    setVolume(0);
  }, []);

  const stopRecorder = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // Ignore
      }
    }
    mediaRecorderRef.current = null;
  }, []);

  const startVolumeMeter = useCallback(async () => {
    if (mediaStreamRef.current) return mediaStreamRef.current;
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      return null;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!openRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return null;
      }
      mediaStreamRef.current = stream;

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        audioCtxRef.current = ctx;
        const src = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 128;
        src.connect(analyser);
        const data = new Uint8Array(analyser.frequencyBinCount);

        const tick = () => {
          if (!openRef.current) return;
          analyser.getByteFrequencyData(data);
          let sum = 0;
          for (let i = 0; i < data.length; i++) sum += data[i];
          const avg = sum / data.length / 180;
          setVolume(Math.min(1, avg));
          rafRef.current = requestAnimationFrame(tick);
        };
        rafRef.current = requestAnimationFrame(tick);
      }
      return stream;
    } catch {
      return null;
    }
  }, []);

  const startListeningLoopRef = useRef<() => void>(() => undefined);

  const sendTranscriptAndSpeak = useCallback(
    async (rawText: string) => {
      const cleaned = rawText.trim();
      if (!cleaned || !openRef.current) return;

      clearTimers();
      stopRecognition();
      setTranscript(cleaned);
      setPhase('thinking');
      setErrorMsg(null);

      try {
        const result = await onSendRef.current(cleaned);
        if (!openRef.current) return;

        if (!result || !result.text) {
          setPhase('listening');
          startListeningLoopRef.current();
          return;
        }

        setReplyPreview(result.text);
        setTranscript('');
        setPhase('speaking');

        const s = settingsRef.current;
        const toSpeak = result.speechText || result.text;
        const hasUrduOrArabic = /[\u0600-\u06FF]/.test(toSpeak);
        const safeUserLang = s.voiceLang.toLowerCase().startsWith('hi') ? 'ur-PK' : s.voiceLang;
        const speakLang = result.speechText
          ? 'ur-PK'
          : hasUrduOrArabic
            ? safeUserLang.startsWith('ps')
              ? 'ps-AF'
              : 'ur-PK'
            : safeUserLang.startsWith('en') || /^[A-Za-z0-9\s.,!?'"():;\-]+$/.test(toSpeak.slice(0, 60))
              ? 'en-US'
              : safeUserLang;

        setActiveSpeakLang(speakLang);

        const started = await speakTextSmart(toSpeak, {
          lang: speakLang,
          ttsVoice: s.ttsVoice,
          voiceMood: s.voiceMood,
          voiceName: s.voiceName,
          rate: s.voiceRate,
          useOnlineTts: s.geminiOnlineEnabled && s.isBrowserOnline,
          onEnd: () => {
            if (!openRef.current) return;
            if (phaseRef.current === 'paused') return;
            restartTimerRef.current = window.setTimeout(() => {
              if (openRef.current && phaseRef.current !== 'paused') {
                startListeningLoopRef.current();
              }
            }, 80);
          },
        });

        if (!started && openRef.current && phaseRef.current !== 'paused') {
          startListeningLoopRef.current();
        }
      } catch {
        if (!openRef.current) return;
        setErrorMsg('Connection issue — trying to listen again.');
        restartTimerRef.current = window.setTimeout(() => {
          if (openRef.current && phaseRef.current !== 'paused') {
            startListeningLoopRef.current();
          }
        }, 900);
      }
    },
    [clearTimers, stopRecognition]
  );

  const startRecorderTurn = useCallback(async () => {
    const stream = await startVolumeMeter();
    if (!stream || !openRef.current) {
      setErrorMsg('Microphone unavailable. Please allow microphone permission.');
      setPhase('error');
      return;
    }
    if (typeof MediaRecorder === 'undefined') {
      setErrorMsg('Voice recording is not supported in this browser.');
      setPhase('error');
      return;
    }

    audioChunksRef.current = [];
    setTranscript('');
    setPhase('listening');

    try {
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : MediaRecorder.isTypeSupported('audio/mp4')
            ? 'audio/mp4'
            : '';
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        if (!openRef.current || phaseRef.current === 'paused') return;
        const blob = new Blob(audioChunksRef.current, {
          type: recorder.mimeType || 'audio/webm',
        });
        audioChunksRef.current = [];
        if (blob.size < 600) {
          startListeningLoopRef.current();
          return;
        }
        setPhase('thinking');
        try {
          const dataUrl = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result ?? ''));
            reader.onerror = () => reject(new Error('Failed to read audio.'));
            reader.readAsDataURL(blob);
          });
          const res = await fetch('/api/transcribe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              audio: { dataUrl },
              languageHint: settingsRef.current.voiceLang,
            }),
          });
          const data = (await res.json().catch(() => ({}))) as { transcript?: string; error?: string };
          if (!res.ok || !data.transcript?.trim()) {
            throw new Error(data.error || 'Could not catch that.');
          }
          await sendTranscriptAndSpeak(data.transcript);
        } catch (err) {
          if (!openRef.current) return;
          setErrorMsg(err instanceof Error ? err.message : 'Transcription failed — tap mic to retry.');
          setPhase('paused');
        }
      };

      recorder.start();
    } catch {
      setErrorMsg('Could not start audio recorder.');
      setPhase('error');
    }
  }, [sendTranscriptAndSpeak, startVolumeMeter]);

  const startListeningLoop = useCallback(() => {
    if (!openRef.current) return;
    clearTimers();
    stopRecognition();

    const Ctor = getSpeechRecCtor();
    if (!Ctor) {
      setUsingRecorderFallback(true);
      void startRecorderTurn();
      return;
    }

    setUsingRecorderFallback(false);
    setTranscript('');
    setPhase('listening');
    setErrorMsg(null);
    void startVolumeMeter();

    try {
      const rec = new Ctor();
      const rawLang = settingsRef.current.voiceLang || 'ur-PK';
      // Strictly block Hindi — remap any hi-* language code to Pakistani Urdu
      rec.lang = rawLang.toLowerCase().startsWith('hi') ? 'ur-PK' : rawLang;
      rec.continuous = true;
      rec.interimResults = true;
      recognitionRef.current = rec;

      let committedText = '';

      rec.onresult = (event) => {
        if (!openRef.current || phaseRef.current !== 'listening') return;
        let interim = '';
        let gotFinalChunk = false;
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const piece = event.results[i][0]?.transcript ?? '';
          if (event.results[i].isFinal) {
            committedText = `${committedText} ${piece}`.trim();
            gotFinalChunk = true;
          } else {
            interim += piece;
          }
        }
        // Strictly strip Devanagari/Hindi characters if browser engine ever emits them
        const combined = `${committedText} ${interim}`.replace(/[\u0900-\u097F]+/g, '').trim();
        if (!combined) return;
        setTranscript(combined);

        // Gemini-Live-fast auto-submit: 380ms on finalized speech, 700ms on natural pause
        if (silenceTimerRef.current) window.clearTimeout(silenceTimerRef.current);
        silenceTimerRef.current = window.setTimeout(
          () => {
            if (openRef.current && phaseRef.current === 'listening' && transcriptRef.current.trim()) {
              void sendTranscriptAndSpeak(transcriptRef.current);
            }
          },
          gotFinalChunk ? 380 : 700
        );
      };

      rec.onerror = (event) => {
        if (!openRef.current) return;
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setErrorMsg('Microphone permission blocked. Please allow microphone access in browser settings.');
          setPhase('error');
          return;
        }
        if (event.error === 'no-speech' || event.error === 'aborted') {
          return;
        }
        // Switch cleanly to MediaRecorder fallback if Web Speech API fails online
        setUsingRecorderFallback(true);
        void startRecorderTurn();
      };

      rec.onend = () => {
        if (!openRef.current) return;
        if (phaseRef.current === 'listening') {
          // If user spoke right before Web Speech auto-ended, send it now; else keep listening!
          if (transcriptRef.current.trim()) {
            void sendTranscriptAndSpeak(transcriptRef.current);
          } else {
            restartTimerRef.current = window.setTimeout(() => {
              if (openRef.current && phaseRef.current === 'listening') {
                startListeningLoopRef.current();
              }
            }, 80);
          }
        }
      };

      rec.start();
    } catch {
      setUsingRecorderFallback(true);
      void startRecorderTurn();
    }
  }, [clearTimers, sendTranscriptAndSpeak, startRecorderTurn, startVolumeMeter, stopRecognition]);

  useEffect(() => {
    startListeningLoopRef.current = startListeningLoop;
  }, [startListeningLoop]);

  // Boot live session when overlay opens, tear down completely on close
  useEffect(() => {
    if (!open) {
      clearTimers();
      stopRecognition();
      stopRecorder();
      stopSpeaking();
      stopVolumeMeter();
      setTranscript('');
      setReplyPreview('');
      setErrorMsg(null);
      setPhase('starting');
      return;
    }

    let cancelled = false;
    setPhase('starting');
    setReplyPreview('');
    setTranscript('');
    setErrorMsg(null);

    void (async () => {
      const perm = await requestMicrophonePermission();
      if (cancelled || !openRef.current) return;
      if (!perm.ok) {
        setErrorMsg(perm.error || 'Microphone permission denied.');
        setPhase('error');
        return;
      }
      startListeningLoop();
    })();

    return () => {
      cancelled = true;
      clearTimers();
      stopRecognition();
      stopRecorder();
      stopSpeaking();
      stopVolumeMeter();
    };
  }, [open, clearTimers, startListeningLoop, stopRecognition, stopRecorder, stopSpeaking, stopVolumeMeter]);

  if (!open) return null;

  const handleOrbTap = () => {
    if (phase === 'speaking') {
      // Barge-in! Interrupt assistant immediately and listen
      stopSpeaking();
      startListeningLoop();
      return;
    }
    if (phase === 'listening' && usingRecorderFallback) {
      stopRecorder();
      return;
    }
    if (phase === 'listening' && transcript.trim()) {
      void sendTranscriptAndSpeak(transcript);
      return;
    }
    if (phase === 'paused' || phase === 'error') {
      startListeningLoop();
    }
  };

  const handleTogglePause = () => {
    if (phase === 'paused') {
      startListeningLoop();
      return;
    }
    clearTimers();
    stopRecognition();
    stopRecorder();
    stopSpeaking();
    setPhase('paused');
  };

  const handleSendNow = () => {
    if (phase === 'listening' && usingRecorderFallback) {
      stopRecorder();
      return;
    }
    if (transcript.trim()) {
      void sendTranscriptAndSpeak(transcript);
    }
  };

  const statusText =
    phase === 'starting'
      ? 'Connecting live voice...'
      : phase === 'listening'
        ? usingRecorderFallback
          ? 'Tap send when done...'
          : 'Listening...'
        : phase === 'thinking'
          ? 'Thinking...'
          : phase === 'speaking'
            ? 'Speaking — tap to interrupt'
            : phase === 'paused'
              ? 'Paused — tap mic to resume'
              : 'Microphone error';

  const currentLangGroup = voiceLang?.toLowerCase().startsWith('en')
    ? 'en-US'
    : voiceLang?.toLowerCase().startsWith('ps')
      ? 'ps-AF'
      : 'ur-PK';

  const handleSwitchLiveLang = (code: string) => {
    settingsRef.current = { ...settingsRef.current, voiceLang: code };
    setActiveSpeakLang(code);
    onChangeVoiceLang?.(code);
    if (phase === 'listening' || phase === 'paused' || phase === 'error') {
      startListeningLoop();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="OFF.Ai Live Voice Conversation"
      className="fixed inset-0 z-50 flex flex-col justify-between luma-ambient px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(1.75rem,env(safe-area-inset-bottom))] text-slate-100"
    >
      {/* Top bar */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className={`h-2.5 w-2.5 shrink-0 rounded-full ${
              phase === 'listening'
                ? 'bg-sky-300 animate-pulse'
                : phase === 'speaking'
                  ? 'bg-emerald-300 animate-pulse'
                  : phase === 'thinking'
                    ? 'bg-indigo-300 animate-ping'
                    : 'bg-slate-500'
            }`}
          />
          <div className="min-w-0">
            <div className="text-[15px] font-semibold tracking-tight text-white truncate">
              OFF.Ai Live
            </div>
            <div className="text-[11px] text-sky-200/80 truncate">
              {ttsVoice} · {voiceMood.charAt(0).toUpperCase() + voiceMood.slice(1)} Voice
            </div>
          </div>
        </div>

        {/* 1-tap speech recognition language switch so English/Urdu/Pashto always transcribe in the exact script */}
        <div className="inline-flex items-center rounded-full bg-white/10 p-0.5 ring-1 ring-sky-200/20">
          {[
            { code: 'ur-PK', label: 'Urdu' },
            { code: 'en-US', label: 'EN' },
            { code: 'ps-AF', label: 'PS' },
          ].map((opt) => {
            const active = currentLangGroup === opt.code;
            return (
              <button
                key={opt.code}
                type="button"
                onClick={() => handleSwitchLiveLang(opt.code)}
                className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  active
                    ? 'bg-sky-500 text-white'
                    : 'text-slate-200 hover:bg-white/10'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close Live Voice"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/10 text-white ring-1 ring-sky-200/20 hover:bg-white/20 transition-colors"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Center animated 3D robot avatar + speaker vibration ring + live captions */}
      <div className="flex flex-1 flex-col items-center justify-center gap-6 min-h-0 px-2">
        <RobotAvatarStage
          phase={phase}
          micVolume={volume}
          speakLang={activeSpeakLang}
          onTap={handleOrbTap}
          ariaLabel={statusText}
        />

        <div className="w-full max-w-md space-y-3 text-center">
          <p className="text-sm font-semibold tracking-wide text-sky-100">{statusText}</p>

          {errorMsg && (
            <p className="rounded-xl bg-rose-500/15 px-3.5 py-2 text-xs text-rose-200 ring-1 ring-rose-400/30">
              {errorMsg}
            </p>
          )}

          {transcript && (
            <div
              dir="auto"
              className="rounded-2xl bg-[#0a1730]/85 px-4 py-3 text-[15px] leading-relaxed text-white ring-1 ring-sky-300/25 backdrop-blur-sm"
            >
              {transcript}
            </div>
          )}

          {!transcript && replyPreview && (
            <div
              dir="auto"
              className="max-h-36 overflow-y-auto rounded-2xl bg-[#0a1730]/65 px-4 py-3 text-[14px] leading-relaxed text-sky-100/90 ring-1 ring-sky-200/15"
            >
              {replyPreview}
            </div>
          )}

          {!transcript && !replyPreview && !errorMsg && (
            <p className="text-xs leading-relaxed text-sky-200/65">
              Speak naturally in English, Urdu, Roman Urdu, or Pashto.
            </p>
          )}
        </div>
      </div>

      {/* Bottom controls */}
      <div className="flex items-center justify-center gap-5">
        <button
          type="button"
          onClick={handleTogglePause}
          aria-label={phase === 'paused' ? 'Resume live voice' : 'Pause live voice'}
          className="flex h-14 w-14 items-center justify-center rounded-full bg-[#0d1e3a] text-white ring-1 ring-sky-200/25 hover:bg-sky-900/60 transition-colors"
        >
          {phase === 'paused' ? <Play className="h-5 w-5" /> : <Pause className="h-5 w-5" />}
        </button>

        {phase === 'listening' && (transcript.trim() || usingRecorderFallback) && (
          <button
            type="button"
            onClick={handleSendNow}
            aria-label="Send spoken message now"
            className="flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-sky-200 via-sky-400 to-blue-500 text-slate-950 shadow-[0_0_24px_-4px_rgba(56,189,248,0.7)] hover:brightness-110 transition-all"
          >
            {usingRecorderFallback ? <Mic className="h-5 w-5" /> : <Send className="h-5 w-5" />}
          </button>
        )}

        <button
          type="button"
          onClick={onClose}
          aria-label="End live voice session"
          className="flex h-14 w-14 items-center justify-center rounded-full bg-rose-500 text-white shadow-[0_0_24px_-4px_rgba(244,63,94,0.6)] hover:bg-rose-400 transition-colors"
        >
          <X className="h-6 w-6" />
        </button>
      </div>
    </div>
  );
};

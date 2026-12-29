import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileDown,
  FileText,
  Languages,
  Loader2,
  Menu,
  Mic,
  PenLine,
  Save,
  Square,
  Trash2,
  Volume2,
} from 'lucide-react';
import { GeminiTtsVoice, VoiceNote } from '../types/assistant';
import { exportAsDocx, exportAsPdf } from '../utils/docExport';
import {
  buildOfflineTopicOutline,
  detectLanguageLabel,
  translateOffline,
} from '../utils/offlineTranslate';
import { requestMicrophonePermission, speakTextSmart, stopSpeaking } from '../utils/speech';

interface VoiceNotesViewProps {
  voiceNotes: VoiceNote[];
  geminiOnlineEnabled: boolean;
  isBrowserOnline: boolean;
  ttsVoice: GeminiTtsVoice;
  voiceMood?: import('../types/assistant').VoiceMood;
  voiceRate: number;
  onSaveVoiceNote: (note: Omit<VoiceNote, 'id' | 'createdAt'>) => void;
  onDeleteVoiceNote: (id: string) => void;
  onSaveToSmartNotes: (title: string, content: string) => void;
  onOpenMobileMenu: () => void;
}

const LANG_HINTS = [
  { code: '', label: 'Auto (UR / PS / EN)' },
  { code: 'Urdu', label: 'Urdu (اردو)' },
  { code: 'Pashto', label: 'Pashto (پښتو)' },
  { code: 'Roman Urdu', label: 'Roman Urdu' },
  { code: 'English', label: 'English' },
];

export const VoiceNotesView: React.FC<VoiceNotesViewProps> = ({
  voiceNotes,
  geminiOnlineEnabled,
  isBrowserOnline,
  ttsVoice,
  voiceMood = 'natural',
  voiceRate,
  onSaveVoiceNote,
  onDeleteVoiceNote,
  onSaveToSmartNotes,
  onOpenMobileMenu,
}) => {
  const [langHint, setLangHint] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isProcessing, setIsProcessing] = useState<'translate-en' | 'translate-ur' | 'topic' | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const [recordedAudioUrl, setRecordedAudioUrl] = useState<string | null>(null);
  const [recordedAudioExt, setRecordedAudioExt] = useState<string>('webm');

  const [originalText, setOriginalText] = useState('');
  const [detectedLanguage, setDetectedLanguage] = useState('');
  const [englishTranslation, setEnglishTranslation] = useState('');
  const [urduTranslation, setUrduTranslation] = useState('');
  const [topicTitle, setTopicTitle] = useState('');
  const [topicBody, setTopicBody] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        try {
          recorderRef.current.stop();
        } catch {
          // Ignore.
        }
      }
      streamRef.current?.getTracks().forEach((t) => t.stop());
      stopSpeaking();
    };
  }, []);

  useEffect(() => {
    return () => {
      if (recordedAudioUrl) URL.revokeObjectURL(recordedAudioUrl);
    };
  }, [recordedAudioUrl]);

  const stopTracks = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  };

  const handleStartRecording = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    stopSpeaking();

    const perm = await requestMicrophonePermission();
    if (!perm.ok) {
      setErrorMsg(perm.error ?? 'Microphone access denied.');
      return;
    }

    if (typeof MediaRecorder === 'undefined') {
      setErrorMsg(
        'Voice recording is not supported in this browser. Type or paste your Urdu, Pashto, or English text below.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const mimeCandidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'];
      const chosenMime = mimeCandidates.find((m) => MediaRecorder.isTypeSupported?.(m)) ?? '';
      const recorder = chosenMime
        ? new MediaRecorder(stream, { mimeType: chosenMime })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = async () => {
        if (timerRef.current) {
          window.clearInterval(timerRef.current);
          timerRef.current = null;
        }
        stopTracks();
        setIsRecording(false);

        const mimeType = chosenMime || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: mimeType });
        if (blob.size < 400) {
          setErrorMsg('Recording was too short. Speak clearly for at least 1–2 seconds.');
          return;
        }

        // Always keep downloadable audio locally so the user can save it to their phone/laptop!
        const nextExt = mimeType.includes('mp4') ? 'm4a' : mimeType.includes('ogg') ? 'ogg' : 'webm';
        setRecordedAudioExt(nextExt);
        setRecordedAudioUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return URL.createObjectURL(blob);
        });

        if (!isBrowserOnline || !geminiOnlineEnabled) {
          setInfoMsg(
            'Audio recorded offline! You can play or download it directly to your phone/laptop below. Turn on Gemini Online to transcribe Urdu/Pashto audio automatically.'
          );
          return;
        }

        setIsTranscribing(true);
        try {
          const dataUrl = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result ?? ''));
            reader.onerror = () => reject(new Error('Failed to read audio recording.'));
            reader.readAsDataURL(blob);
          });

          const res = await fetch('/api/transcribe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              audio: { dataUrl },
              languageHint: langHint || undefined,
            }),
          });
          const data = (await res.json().catch(() => ({}))) as {
            transcript?: string;
            error?: string;
          };
          if (!res.ok || !data.transcript) {
            throw new Error(data.error || 'Could not transcribe audio.');
          }
          setOriginalText((prev) =>
            prev.trim() ? `${prev.trim()} ${data.transcript}` : data.transcript!
          );
          setInfoMsg('Audio transcribed! You can download the recording or export PDF/DOCX below.');
        } catch (err) {
          setErrorMsg(
            err instanceof Error
              ? err.message
              : 'Transcription failed — your audio recording is still saved below to download.'
          );
        } finally {
          setIsTranscribing(false);
        }
      };

      recorderRef.current = recorder;
      setRecordSeconds(0);
      recorder.start();
      setIsRecording(true);
      timerRef.current = window.setInterval(() => {
        setRecordSeconds((s) => s + 1);
      }, 1000);
    } catch {
      stopTracks();
      setErrorMsg('Unable to start recording. Check microphone permissions.');
      setIsRecording(false);
    }
  };

  const handleStopRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
  };

  const handleTranslate = async (target: 'en' | 'ur') => {
    const trimmed = originalText.trim();
    if (!trimmed) {
      setErrorMsg('Record or type your text in Urdu, Pashto, Roman Urdu, or English first.');
      return;
    }
    setErrorMsg(null);
    setInfoMsg(null);

    // Offline instant phrasebook translation!
    if (!isBrowserOnline || !geminiOnlineEnabled) {
      const off = translateOffline(trimmed, target);
      setDetectedLanguage(off.detectedLanguage);
      if (off.translated) {
        if (target === 'en') {
          setEnglishTranslation(off.translated);
        } else {
          setUrduTranslation(off.translated);
        }
        onSaveVoiceNote({
          originalText: trimmed,
          detectedLanguage: off.detectedLanguage,
          englishTranslation: target === 'en' ? off.translated : englishTranslation || undefined,
          urduTranslation: target === 'ur' ? off.translated : urduTranslation || undefined,
        });
        setInfoMsg(off.note);
      } else {
        setErrorMsg(off.note);
      }
      return;
    }

    setIsProcessing(target === 'en' ? 'translate-en' : 'translate-ur');
    try {
      if (target === 'en') {
        const res = await fetch('/api/voice-note/process', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ transcript: trimmed, mode: 'translate' }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          detectedLanguage?: string;
          englishTranslation?: string;
          error?: string;
        };
        if (!res.ok) throw new Error(data.error || 'Translation failed.');
        const lang = data.detectedLanguage || detectLanguageLabel(trimmed);
        const en = data.englishTranslation || '';
        setDetectedLanguage(lang);
        setEnglishTranslation(en);
        onSaveVoiceNote({
          originalText: trimmed,
          detectedLanguage: lang,
          englishTranslation: en,
          urduTranslation: urduTranslation || undefined,
        });
      } else {
        const res = await fetch('/api/assistant', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt: `Translate the following text accurately into natural Urdu script (اردو). Return ONLY the Urdu translation without extra commentary:\n\n${trimmed}`,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as { text?: string; error?: string };
        if (!res.ok || !data.text) throw new Error(data.error || 'Urdu translation failed.');
        const lang = detectLanguageLabel(trimmed);
        setDetectedLanguage(lang);
        setUrduTranslation(data.text.trim());
        onSaveVoiceNote({
          originalText: trimmed,
          detectedLanguage: lang,
          englishTranslation: englishTranslation || undefined,
          urduTranslation: data.text.trim(),
        });
      }
    } catch (err) {
      // Graceful offline fallback if network fails
      const fallback = translateOffline(trimmed, target);
      if (fallback.translated) {
        if (target === 'en') setEnglishTranslation(fallback.translated);
        else setUrduTranslation(fallback.translated);
        setInfoMsg(`Online unavailable — used offline phrasebook: ${fallback.note}`);
      } else {
        setErrorMsg(err instanceof Error ? err.message : 'Translation failed.');
      }
    } finally {
      setIsProcessing(null);
    }
  };

  const handleWriteTopic = async () => {
    const trimmed = originalText.trim();
    if (!trimmed) {
      setErrorMsg('Record or type your text first.');
      return;
    }
    setErrorMsg(null);
    setInfoMsg(null);

    if (!isBrowserOnline || !geminiOnlineEnabled) {
      const outline = buildOfflineTopicOutline(trimmed);
      setDetectedLanguage(outline.detectedLanguage);
      setTopicTitle(outline.title);
      setTopicBody(outline.body);
      onSaveVoiceNote({
        originalText: trimmed,
        detectedLanguage: outline.detectedLanguage,
        englishTranslation: englishTranslation || undefined,
        urduTranslation: urduTranslation || undefined,
        topicTitle: outline.title,
        topicBody: outline.body,
      });
      setInfoMsg(
        'Created a structured English topic outline offline! Turn on Gemini Online anytime for a full essay.'
      );
      return;
    }

    setIsProcessing('topic');
    try {
      const res = await fetch('/api/voice-note/process', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transcript: trimmed, mode: 'topic' }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        detectedLanguage?: string;
        englishTranslation?: string;
        topicTitle?: string;
        topicBody?: string;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || 'Topic generation failed.');
      const lang = data.detectedLanguage || detectLanguageLabel(trimmed);
      const trans = data.englishTranslation || '';
      const nextTitle = data.topicTitle || 'English Topic';
      const nextBody = data.topicBody || '';
      setDetectedLanguage(lang);
      setEnglishTranslation(trans);
      setTopicTitle(nextTitle);
      setTopicBody(nextBody);
      onSaveVoiceNote({
        originalText: trimmed,
        detectedLanguage: lang,
        englishTranslation: trans,
        urduTranslation: urduTranslation || undefined,
        topicTitle: nextTitle,
        topicBody: nextBody,
      });
    } catch {
      const outline = buildOfflineTopicOutline(trimmed);
      setTopicTitle(outline.title);
      setTopicBody(outline.body);
      setInfoMsg('Created an offline English topic outline because online AI was unavailable.');
    } finally {
      setIsProcessing(null);
    }
  };

  const handleSaveOriginalOffline = () => {
    const trimmed = originalText.trim();
    if (!trimmed) {
      setErrorMsg('Write or record text first.');
      return;
    }
    const lang = detectedLanguage || detectLanguageLabel(trimmed);
    onSaveVoiceNote({
      originalText: trimmed,
      detectedLanguage: lang,
      englishTranslation: englishTranslation || undefined,
      urduTranslation: urduTranslation || undefined,
      topicTitle: topicTitle || undefined,
      topicBody: topicBody || undefined,
    });
    setInfoMsg('Voice note saved permanently offline.');
  };

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1500);
    } catch {
      // Ignore.
    }
  };

  const handleSpeak = (text: string) => {
    void speakTextSmart(text, {
      ttsVoice,
      voiceMood,
      rate: voiceRate,
      useOnlineTts: geminiOnlineEnabled && isBrowserOnline,
    });
  };

  const buildCombinedDoc = () => {
    const parts: string[] = [];
    if (originalText.trim()) parts.push(`Original (${detectedLanguage || 'Auto'}):\n${originalText.trim()}`);
    if (englishTranslation.trim()) parts.push(`English Translation:\n${englishTranslation.trim()}`);
    if (urduTranslation.trim()) parts.push(`Urdu Translation:\n${urduTranslation.trim()}`);
    if (topicBody.trim()) parts.push(`${topicTitle || 'English Topic'}:\n${topicBody.trim()}`);
    return parts.join('\n\n');
  };

  const formatDuration = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="flex h-full min-h-0 flex-col luma-ambient overflow-hidden">
      <header className="flex h-16 shrink-0 items-center justify-between border-b border-sky-900/40 px-4 sm:px-6 bg-[#060b16]/85 backdrop-blur-md">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="md:hidden flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-300 hover:bg-sky-950/60"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="min-w-0">
            <h1 className="text-[15px] font-semibold tracking-tight text-slate-100 truncate">
              Voice Notes
            </h1>
            <p className="text-xs text-sky-300/75 truncate">
              Offline recording, download, EN↔UR translation &amp; PDF/DOCX export
            </p>
          </div>
        </div>
      </header>

      <div className="flex-1 min-h-0 overflow-y-auto px-4 py-6 sm:px-6">
        <div className="mx-auto max-w-3xl space-y-6 pb-8">
          {/* Recorder & Editor */}
          <section className="rounded-2xl bg-[#0b1424]/95 p-5 ring-1 ring-sky-900/55 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
                <Mic className="h-4 w-4 text-sky-300" />
                <h2>Record or Paste Voice Note</h2>
              </div>

              <select
                value={langHint}
                onChange={(e) => setLangHint(e.target.value)}
                className="rounded-lg bg-[#070f1d] px-2.5 py-1.5 text-xs text-slate-200 ring-1 ring-sky-900/60 focus:outline-none focus:ring-sky-400/50"
              >
                {LANG_HINTS.map((h) => (
                  <option key={h.code || 'auto'} value={h.code}>
                    {h.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Record Controls */}
            <div className="flex flex-wrap items-center gap-3">
              {isRecording ? (
                <button
                  type="button"
                  onClick={handleStopRecording}
                  className="animate-voice-ring inline-flex items-center gap-2 rounded-xl bg-rose-500 px-4 py-2.5 text-xs font-semibold text-white hover:bg-rose-400 transition-colors"
                >
                  <Square className="h-3.5 w-3.5 fill-current" />
                  <span>Stop ({formatDuration(recordSeconds)})</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={isTranscribing}
                  onClick={handleStartRecording}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-br from-sky-400 to-blue-500 px-4 py-2.5 text-xs font-semibold text-slate-950 hover:brightness-110 transition-all disabled:opacity-60"
                >
                  {isTranscribing ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Mic className="h-4 w-4" />
                  )}
                  <span>{isTranscribing ? 'Transcribing...' : 'Start Recording'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleSaveOriginalOffline}
                className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500/14 px-3.5 py-2.5 text-xs font-medium text-sky-200 ring-1 ring-sky-400/25 hover:bg-sky-500/24 transition-colors"
              >
                <Save className="h-3.5 w-3.5" />
                <span>Save Note Offline</span>
              </button>
            </div>

            {/* Playable & Downloadable Recorded Audio */}
            {recordedAudioUrl && (
              <div className="flex flex-wrap items-center gap-3 rounded-xl bg-[#070f1d] p-3 ring-1 ring-sky-900/55">
                <audio controls src={recordedAudioUrl} className="h-9 flex-1 min-w-[200px]" />
                <a
                  href={recordedAudioUrl}
                  download={`off-ai-voice-note-${new Date().toISOString().slice(0, 10)}.${recordedAudioExt}`}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500/20 px-3 py-2 text-xs font-medium text-sky-200 ring-1 ring-sky-400/35 hover:bg-sky-500/30"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Save Audio to Device</span>
                </a>
              </div>
            )}

            <textarea
              dir="auto"
              rows={4}
              value={originalText}
              onChange={(e) => setOriginalText(e.target.value)}
              placeholder="Your transcribed voice note appears here — or type/paste in Urdu (اردو), Pashto (پښتو), Roman Urdu, or English..."
              className="w-full rounded-xl bg-[#070f1d] px-3.5 py-3 text-sm leading-relaxed text-slate-100 placeholder:text-slate-500 ring-1 ring-sky-900/60 focus:outline-none focus:ring-sky-400/55 resize-none"
            />

            {errorMsg && (
              <div className="rounded-lg bg-amber-500/12 px-3 py-2 text-xs text-amber-200 ring-1 ring-amber-400/30">
                {errorMsg}
              </div>
            )}
            {infoMsg && (
              <div className="rounded-lg bg-sky-500/12 px-3 py-2 text-xs text-sky-200 ring-1 ring-sky-400/30">
                {infoMsg}
              </div>
            )}

            {/* Action buttons: Translate EN, Translate UR, Write English Topic, Export PDF/DOCX */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={isProcessing !== null}
                onClick={() => handleTranslate('en')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500/16 px-3.5 py-2 text-xs font-medium text-sky-100 ring-1 ring-sky-400/35 hover:bg-sky-500/26 transition-colors disabled:opacity-60"
              >
                {isProcessing === 'translate-en' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Languages className="h-3.5 w-3.5" />
                )}
                <span>To English</span>
              </button>

              <button
                type="button"
                disabled={isProcessing !== null}
                onClick={() => handleTranslate('ur')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500/16 px-3.5 py-2 text-xs font-medium text-sky-100 ring-1 ring-sky-400/35 hover:bg-sky-500/26 transition-colors disabled:opacity-60"
              >
                {isProcessing === 'translate-ur' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Languages className="h-3.5 w-3.5" />
                )}
                <span>To Urdu (اردو)</span>
              </button>

              <button
                type="button"
                disabled={isProcessing !== null}
                onClick={handleWriteTopic}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-500/18 px-3.5 py-2 text-xs font-medium text-blue-100 ring-1 ring-blue-400/35 hover:bg-blue-500/28 transition-colors disabled:opacity-60"
              >
                {isProcessing === 'topic' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <PenLine className="h-3.5 w-3.5" />
                )}
                <span>Write English Topic</span>
              </button>

              {buildCombinedDoc() && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      exportAsPdf(topicTitle || 'OFF.Ai Voice Note', buildCombinedDoc())
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800/90 px-3 py-2 text-xs font-medium text-slate-200 ring-1 ring-slate-700 hover:bg-slate-700"
                  >
                    <FileDown className="h-3.5 w-3.5 text-sky-300" />
                    <span>PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void exportAsDocx(topicTitle || 'OFF.Ai Voice Note', buildCombinedDoc())
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800/90 px-3 py-2 text-xs font-medium text-slate-200 ring-1 ring-slate-700 hover:bg-slate-700"
                  >
                    <FileDown className="h-3.5 w-3.5 text-sky-300" />
                    <span>DOCX</span>
                  </button>
                </>
              )}
            </div>
          </section>

          {/* Translation Output Cards */}
          {(englishTranslation || urduTranslation || topicBody) && (
            <div className="space-y-4">
              {englishTranslation && (
                <div className="rounded-2xl bg-[#0b1424]/95 p-5 ring-1 ring-sky-400/25 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-sky-300">
                      English Translation {detectedLanguage && `· from ${detectedLanguage}`}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleSpeak(englishTranslation)}
                        className="text-slate-400 hover:text-sky-200"
                        aria-label="Speak English translation"
                      >
                        <Volume2 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopy('en', englishTranslation)}
                        className="text-slate-400 hover:text-sky-200"
                        aria-label="Copy English translation"
                      >
                        {copiedKey === 'en' ? (
                          <Check className="h-4 w-4 text-sky-300" />
                        ) : (
                          <Copy className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>
                  <p className="text-sm leading-relaxed text-slate-100 whitespace-pre-wrap">
                    {englishTranslation}
                  </p>
                </div>
              )}

              {urduTranslation && (
                <div className="rounded-2xl bg-[#0b1424]/95 p-5 ring-1 ring-sky-400/25 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-sky-300">Urdu Translation (اردو)</span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleSpeak(urduTranslation)}
                        className="text-slate-400 hover:text-sky-200"
                        aria-label="Speak Urdu translation"
                      >
                        <Volume2 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopy('ur', urduTranslation)}
                        className="text-slate-400 hover:text-sky-200"
                        aria-label="Copy Urdu translation"
                      >
                        {copiedKey === 'ur' ? (
                          <Check className="h-4 w-4 text-sky-300" />
                        ) : (
                          <Copy className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>
                  <p dir="rtl" className="text-base leading-loose text-slate-100 whitespace-pre-wrap">
                    {urduTranslation}
                  </p>
                </div>
              )}

              {topicBody && (
                <div className="rounded-2xl bg-[#0b1424]/95 p-5 ring-1 ring-blue-400/30 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-base font-semibold text-slate-50">{topicTitle}</h3>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          onSaveToSmartNotes(topicTitle || 'English Topic', topicBody)
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-sky-500/18 px-2.5 py-1 text-xs font-medium text-sky-200 ring-1 ring-sky-400/30 hover:bg-sky-500/28"
                      >
                        <FileText className="h-3.5 w-3.5" />
                        <span>Save to Notes</span>
                      </button>
                    </div>
                  </div>
                  <p className="text-sm leading-relaxed text-slate-200 whitespace-pre-wrap">
                    {topicBody}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Saved History */}
          <section className="space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-sky-300/80 px-1">
              Saved Voice Notes ({voiceNotes.length})
            </h2>
            {voiceNotes.length === 0 ? (
              <div className="rounded-2xl bg-[#0b1424]/60 p-8 text-center text-sm text-slate-400 ring-1 ring-sky-900/40">
                No saved voice notes yet.
              </div>
            ) : (
              voiceNotes.map((vn) => {
                const content = [
                  vn.originalText,
                  vn.englishTranslation ? `\nEnglish:\n${vn.englishTranslation}` : '',
                  vn.urduTranslation ? `\nUrdu:\n${vn.urduTranslation}` : '',
                  vn.topicBody ? `\n${vn.topicTitle ?? 'Topic'}:\n${vn.topicBody}` : '',
                ].join('\n');
                return (
                  <div
                    key={vn.id}
                    className="rounded-2xl bg-[#0b1424]/90 p-4 ring-1 ring-sky-900/50 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
                      <span className="font-medium text-sky-300">{vn.detectedLanguage}</span>
                      <span className="font-mono">
                        {new Date(vn.createdAt).toLocaleString([], {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    <p dir="auto" className="text-sm text-slate-100 whitespace-pre-wrap">
                      {vn.originalText}
                    </p>
                    {vn.englishTranslation && (
                      <p className="text-xs text-sky-200/90 border-l-2 border-sky-500/40 pl-2.5">
                        {vn.englishTranslation}
                      </p>
                    )}
                    {vn.urduTranslation && (
                      <p
                        dir="rtl"
                        className="text-sm text-sky-200/90 border-r-2 border-sky-500/40 pr-2.5"
                      >
                        {vn.urduTranslation}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => exportAsPdf(vn.topicTitle || 'OFF.Ai Voice Note', content)}
                        className="inline-flex items-center gap-1 rounded-lg bg-slate-800/80 px-2.5 py-1 text-[11px] text-slate-200 hover:bg-slate-700"
                      >
                        <FileDown className="h-3 w-3 text-sky-300" />
                        <span>PDF</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void exportAsDocx(vn.topicTitle || 'OFF.Ai Voice Note', content)}
                        className="inline-flex items-center gap-1 rounded-lg bg-slate-800/80 px-2.5 py-1 text-[11px] text-slate-200 hover:bg-slate-700"
                      >
                        <FileDown className="h-3 w-3 text-sky-300" />
                        <span>DOCX</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onSaveToSmartNotes(vn.topicTitle || 'Voice Note', content)
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-sky-500/12 px-2.5 py-1 text-[11px] text-sky-200 hover:bg-sky-500/22"
                      >
                        <FileText className="h-3 w-3" />
                        <span>To Smart Notes</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteVoiceNote(vn.id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-rose-500/10 px-2.5 py-1 text-[11px] text-rose-300 hover:bg-rose-500/20 ml-auto"
                      >
                        <Trash2 className="h-3 w-3" />
                        <span>Delete</span>
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </section>
        </div>
      </div>
    </div>
  );
};

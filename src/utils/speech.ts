// Audio utilities for OFF.Ai:
// - Explicit microphone permission prompt
// - Flawless native Pakistani Urdu / Pashto / English TTS via Gemini TTS API
// - Real Web Audio API deep bass & baritone mastering for commanding Thanos-style male voice
// - Fast offline fallback to device speechSynthesis

import { GeminiTtsVoice, VoiceMood } from '../types/assistant';

const FEMALE_VOICES = new Set<GeminiTtsVoice>(['Aoede', 'Kore', 'Leda', 'Zephyr', 'Despina']);

let currentAudioElement: HTMLAudioElement | null = null;
let currentBufferSource: AudioBufferSourceNode | null = null;
let sharedAudioContext: AudioContext | null = null;
let speechAnalyser: AnalyserNode | null = null;
let speechAnalyserData: Uint8Array<ArrayBuffer> | null = null;
let fallbackSpeakingActive = false;
let currentSpeakRequestId = 0;

export function getActiveSpeechLevel(): number {
  if (speechAnalyser && speechAnalyserData && currentBufferSource) {
    try {
      speechAnalyser.getByteTimeDomainData(speechAnalyserData);
      let sum = 0;
      for (let i = 0; i < speechAnalyserData.length; i++) {
        const v = (speechAnalyserData[i] - 128) / 128;
        sum += v * v;
      }
      const rms = Math.sqrt(sum / speechAnalyserData.length);
      return Math.min(1, rms * 3.8);
    } catch {
      return 0;
    }
  }
  if (fallbackSpeakingActive) {
    const t = performance.now() / 1000;
    return Math.max(0.08, Math.min(0.92, Math.abs(Math.sin(t * 11.5) * Math.cos(t * 4.3)) * 0.95));
  }
  return 0;
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!sharedAudioContext) {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    sharedAudioContext = new AudioCtx();
  }
  return sharedAudioContext;
}

function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

export function getAvailableVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  return window.speechSynthesis.getVoices();
}

export async function requestMicrophonePermission(): Promise<{
  ok: boolean;
  error?: string;
}> {
  if (
    typeof navigator === 'undefined' ||
    !navigator.mediaDevices ||
    !navigator.mediaDevices.getUserMedia
  ) {
    return { ok: true };
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    stream.getTracks().forEach((track) => track.stop());
    return { ok: true };
  } catch (err) {
    const name = err instanceof Error ? err.name : '';
    if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
      return {
        ok: false,
        error:
          'Microphone permission blocked. Tap the lock/site icon in your browser bar and allow Microphone access.',
      };
    }
    if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
      return {
        ok: false,
        error: 'No microphone was detected on this device.',
      };
    }
    return {
      ok: false,
      error: 'Could not access the microphone. Check browser permissions and try again.',
    };
  }
}

export function stripMarkdownForSpeech(text: string): string {
  return text
    .replace(/<<<SPEECH_URDU>>>[\s\S]*$/i, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/^[•\-*]\s+/gm, '')
    .replace(/\s+/g, ' ')
    .trim();
}

const ROMAN_URDU_PATTERN =
  /\b(yaar|bhai|dost|sir|boss|kaise|kaisa|kaisi|kya|haal|shukriya|meherbani|theek|sahi|galat|haan|han|nahi|nai|acha|accha|bahut|bohat|thoda|zyada|jaldi|bilkul|zaroor|baat|batao|bata|karo|karen|karna|karne|karta|karti|karte|hoon|hun|hai|hain|tha|thi|the|hoga|hogi|honge|hua|hui|gaya|gayi|gaye|raha|rahi|rahe|sakta|sakti|sakte|mera|meri|mere|tera|teri|tere|tum|tumhara|aap|aapka|aapki|aapko|mujhe|mujhko|apna|apni|apne|yeh|ye|woh|wo|abhi|pehle|baad|madad|kaam|paisa|paise|masla|hal|jawab|sawal|bhej|dekh|sun|bolo|bol|likh|parh|naam|waqt|tareekh|salam|assalam|walaikum|allah|hafiz|samajh|lekin|magar|kyun|kyunki|kidhar|kahan|kab|kaun|kitna|kitni|bara|chota|naya|purana|ji|mat|bas|sirf|bhi|phir|toh|mein|hukum|shabash|mazaa|zindabad)\b/i;

export function detectTextLanguageCode(text: string, fallback = 'ur-PK'): string {
  // Pashto-specific characters
  if (/[ښږځڅڼړټډېۍؤ]/.test(text)) {
    return 'ps-AF';
  }
  // Urdu / Arabic script — always route straight to Pakistani Urdu
  if (/[\u0600-\u06FF]/.test(text)) {
    return 'ur-PK';
  }
  // Comprehensive Roman Urdu detection
  if (ROMAN_URDU_PATTERN.test(text)) {
    return 'ur-PK';
  }
  return fallback || 'ur-PK';
}

export function stopSpeaking(): void {
  currentSpeakRequestId++;
  fallbackSpeakingActive = false;
  if (currentBufferSource) {
    try {
      currentBufferSource.onended = null;
      currentBufferSource.stop();
      currentBufferSource.disconnect();
    } catch {
      // Ignore stop errors if already ended.
    }
    currentBufferSource = null;
  }
  if (currentAudioElement) {
    try {
      currentAudioElement.pause();
      currentAudioElement.currentTime = 0;
    } catch {
      // Ignore pause errors.
    }
    currentAudioElement = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore synthesis cancel errors.
    }
  }
}

function pickPreferredBrowserVoice(
  voices: SpeechSynthesisVoice[],
  lang: string,
  preferFemale: boolean
): SpeechSynthesisVoice | undefined {
  const langPrefix = lang.slice(0, 2).toLowerCase();
  const maleHints = /male|david|george|mark|daniel|arthur|rishi|asad|salman|uzair|imran|baritone|deep|guy|ryan|eric/i;
  const femaleHints = /female|zira|hazel|susan|aria|jenny|sara|uzma|swara|heera|kalpana|samantha|karen|natasha|neerja|sonia|libby/i;

  const sameLang = voices.filter((v) => v.lang.toLowerCase().startsWith(langPrefix));
  const wanted = sameLang.find((v) => (preferFemale ? femaleHints.test(v.name) : maleHints.test(v.name)));
  if (wanted) return wanted;
  const nonOpposite = sameLang.find((v) => (preferFemale ? !maleHints.test(v.name) : !femaleHints.test(v.name)));
  if (nonOpposite) return nonOpposite;
  if (sameLang[0]) return sameLang[0];

  return voices.find((v) => (preferFemale ? femaleHints.test(v.name) : maleHints.test(v.name)));
}

function speakWithBrowserFallback(
  cleanText: string,
  lang: string,
  voiceName: string | undefined,
  rate: number,
  preferFemale: boolean,
  mood: VoiceMood,
  onEnd?: () => void
): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    onEnd?.();
    return false;
  }

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.lang = lang;
    utterance.rate = Math.min(1.5, Math.max(0.8, mood === 'fast' ? rate * 1.16 : mood === 'calm' ? rate * 0.92 : rate));
    utterance.pitch = mood === 'robotic' ? 0.85 : mood === 'funny' ? 1.12 : mood === 'serious' ? 0.94 : preferFemale ? 1.04 : 1.0;

    const voices = window.speechSynthesis.getVoices();
    if (voiceName) {
      const chosen = voices.find((v) => v.name === voiceName);
      if (chosen) utterance.voice = chosen;
    } else {
      const preferred = pickPreferredBrowserVoice(voices, lang, preferFemale);
      if (preferred) utterance.voice = preferred;
    }

    utterance.onstart = () => {
      fallbackSpeakingActive = true;
    };
    utterance.onend = () => {
      fallbackSpeakingActive = false;
      onEnd?.();
    };
    utterance.onerror = () => {
      fallbackSpeakingActive = false;
      onEnd?.();
    };
    fallbackSpeakingActive = true;
    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    fallbackSpeakingActive = false;
    onEnd?.();
    return false;
  }
}

async function playWithVoiceEffectsChain(
  audioBase64: string,
  rate: number,
  deepMaleMode: boolean,
  mood: VoiceMood,
  requestId: number,
  onEnd?: () => void
): Promise<boolean> {
  const ctx = getAudioContext();
  if (!ctx) return false;

  if (ctx.state === 'suspended') {
    await ctx.resume().catch(() => undefined);
  }

  const arrayBuffer = base64ToArrayBuffer(audioBase64);
  const decoded = await ctx.decodeAudioData(arrayBuffer.slice(0));
  if (requestId !== currentSpeakRequestId) return false;

  const source = ctx.createBufferSource();
  source.buffer = decoded;

  const moodSpeedMult = mood === 'fast' ? 1.15 : mood === 'calm' ? 0.94 : 1.0;
  source.detune.value = 0;
  source.playbackRate.value = Math.min(1.5, Math.max(0.8, rate * moodSpeedMult));

  const analyser = ctx.createAnalyser();
  analyser.fftSize = 256;
  analyser.smoothingTimeConstant = 0.52;
  speechAnalyser = analyser;
  speechAnalyserData = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));

  let oscToStop: OscillatorNode | null = null;

  if (mood === 'robotic') {
    // Crisp futuristic AI robotic voice via subtle ring modulation + bandpass resonance
    const bandpass = ctx.createBiquadFilter();
    bandpass.type = 'bandpass';
    bandpass.frequency.value = 1350;
    bandpass.Q.value = 0.7;

    const modGain = ctx.createGain();
    modGain.gain.value = 0.85;

    const carrier = ctx.createOscillator();
    carrier.type = 'sine';
    carrier.frequency.value = 46;
    const carrierDepth = ctx.createGain();
    carrierDepth.gain.value = 0.28;
    carrier.connect(carrierDepth);
    carrierDepth.connect(modGain.gain);
    carrier.start(0);
    oscToStop = carrier;

    source.connect(bandpass);
    bandpass.connect(modGain);
    modGain.connect(analyser);
    analyser.connect(ctx.destination);
  } else if (deepMaleMode) {
    const gentleWarmth = ctx.createBiquadFilter();
    gentleWarmth.type = 'lowshelf';
    gentleWarmth.frequency.value = 180;
    gentleWarmth.gain.value = 1.5;

    source.connect(gentleWarmth);
    gentleWarmth.connect(analyser);
    analyser.connect(ctx.destination);
  } else {
    source.connect(analyser);
    analyser.connect(ctx.destination);
  }

  currentBufferSource = source;
  source.onended = () => {
    if (oscToStop) {
      try {
        oscToStop.stop();
        oscToStop.disconnect();
      } catch {
        // Ignore cleanup error
      }
    }
    if (currentBufferSource === source) {
      currentBufferSource = null;
    }
    if (requestId === currentSpeakRequestId) {
      onEnd?.();
    }
  };

  source.start(0);
  return true;
}

export async function speakTextSmart(
  rawText: string,
  options: {
    lang?: string;
    ttsVoice?: GeminiTtsVoice;
    voiceMood?: VoiceMood;
    voiceName?: string;
    rate?: number;
    useOnlineTts?: boolean;
    onEnd?: () => void;
  } = {}
): Promise<boolean> {
  stopSpeaking();
  const requestId = currentSpeakRequestId;
  const clean = stripMarkdownForSpeech(rawText);
  if (!clean) {
    options.onEnd?.();
    return false;
  }

  const chosenVoice: GeminiTtsVoice = options.ttsVoice || 'Aoede';
  const mood: VoiceMood = options.voiceMood || 'natural';
  const preferFemale = FEMALE_VOICES.has(chosenVoice);
  const deepMaleMode = chosenVoice === 'Charon' || chosenVoice === 'Fenrir';
  const detectedLang = detectTextLanguageCode(clean, options.lang || 'ur-PK');
  const rate = options.rate ?? 1.0;

  // Use Gemini TTS when online for crystal-clear multilingual speech
  if (
    options.useOnlineTts &&
    typeof navigator !== 'undefined' &&
    navigator.onLine
  ) {
    try {
      const response = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: clean.slice(0, 480),
          language: detectedLang,
          voice: chosenVoice,
          mood,
        }),
      });

      if (requestId !== currentSpeakRequestId) return false;

      if (response.ok) {
        const data = (await response.json()) as {
          audioBase64?: string;
          mimeType?: string;
        };
        if (data.audioBase64 && requestId === currentSpeakRequestId) {
          try {
            const played = await playWithVoiceEffectsChain(
              data.audioBase64,
              rate,
              deepMaleMode,
              mood,
              requestId,
              options.onEnd
            );
            if (played) return true;
          } catch {
            // Fall back to HTMLAudioElement if Web Audio decode isn't supported
          }

          if (requestId !== currentSpeakRequestId) return false;
          const mime = data.mimeType || 'audio/wav';
          const audio = new Audio(`data:${mime};base64,${data.audioBase64}`);
          audio.playbackRate = Math.min(1.6, Math.max(0.8, mood === 'fast' ? rate * 1.15 : mood === 'calm' ? rate * 0.94 : rate));
          currentAudioElement = audio;
          audio.onended = () => {
            if (currentAudioElement === audio) currentAudioElement = null;
            options.onEnd?.();
          };
          audio.onerror = () => {
            if (currentAudioElement === audio) currentAudioElement = null;
            speakWithBrowserFallback(
              clean,
              detectedLang,
              options.voiceName,
              rate,
              preferFemale,
              mood,
              options.onEnd
            );
          };
          await audio.play();
          return true;
        }
      }
    } catch {
      // Fall back to browser speechSynthesis cleanly when online TTS isn't reachable.
    }
  }

  if (requestId !== currentSpeakRequestId) return false;
  return speakWithBrowserFallback(
    clean,
    detectedLang,
    options.voiceName,
    rate,
    preferFemale,
    mood,
    options.onEnd
  );
}

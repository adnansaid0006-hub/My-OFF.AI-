import 'dotenv/config';
import express, { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const isProd = process.env.NODE_ENV === 'production';

// Module-scope Gemini client for text/multimodal tasks
function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: { 'User-Agent': 'aistudio-build' },
    },
  });
}

// Dedicated module-scope audioAi client (v1beta required for TTS & transcription)
let cachedAudioAi: GoogleGenAI | null = null;
let cachedAudioKey = '';
function getAudioAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  if (!cachedAudioAi || cachedAudioKey !== apiKey) {
    cachedAudioKey = apiKey;
    cachedAudioAi = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: { 'User-Agent': 'aistudio-build' },
      },
    });
  }
  return cachedAudioAi;
}

interface HistoryTurn {
  role: 'user' | 'assistant';
  text: string;
}

interface ParsedMedia {
  mimeType: string;
  base64: string;
}

export interface YouTubeVideo {
  id: string;
  title: string;
  channel: string;
  duration: string;
  views: string;
  thumbnail: string;
  url: string;
}

const ALLOWED_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
]);

const ALLOWED_AUDIO_MIMES = new Set([
  'audio/webm',
  'audio/mp4',
  'audio/mpeg',
  'audio/mp3',
  'audio/ogg',
  'audio/wav',
  'audio/aac',
  'audio/x-m4a',
]);

const MAX_IMAGES = 20;

function parseDataUrlMedia(raw: unknown, allowed: Set<string>, normalizeJpg = false): ParsedMedia | null {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = raw as { dataUrl?: unknown; mimeType?: unknown; base64?: unknown };

  if (typeof candidate.dataUrl === 'string') {
    // Allow optional codecs parameter like audio/webm;codecs=opus
    const match = candidate.dataUrl.match(/^data:([a-zA-Z0-9/+.\-]+)(?:;[^,]*)?;base64,(.+)$/);
    if (match) {
      const mime = match[1].toLowerCase();
      if (allowed.has(mime)) {
        return {
          mimeType: normalizeJpg && mime === 'image/jpg' ? 'image/jpeg' : mime,
          base64: match[2],
        };
      }
    }
  }

  if (typeof candidate.mimeType === 'string' && typeof candidate.base64 === 'string') {
    const cleanMime = candidate.mimeType.split(';')[0].trim().toLowerCase();
    if (allowed.has(cleanMime)) {
      return {
        mimeType: normalizeJpg && cleanMime === 'image/jpg' ? 'image/jpeg' : cleanMime,
        base64: candidate.base64,
      };
    }
  }

  return null;
}

function parseImageList(body: Record<string, unknown>): ParsedMedia[] {
  const result: ParsedMedia[] = [];
  if (Array.isArray(body.images)) {
    for (const item of body.images.slice(0, MAX_IMAGES)) {
      const parsed = parseDataUrlMedia(item, ALLOWED_IMAGE_MIMES, true);
      if (parsed) result.push(parsed);
    }
  }
  if (result.length === 0 && body.image) {
    const single = parseDataUrlMedia(body.image, ALLOWED_IMAGE_MIMES, true);
    if (single) result.push(single);
  }
  return result;
}

function sanitizeHistory(raw: unknown): HistoryTurn[] {
  if (!Array.isArray(raw)) return [];
  const turns: HistoryTurn[] = [];
  for (const item of raw.slice(-10)) {
    if (
      item &&
      typeof item === 'object' &&
      'role' in item &&
      'text' in item &&
      (item.role === 'user' || item.role === 'assistant') &&
      typeof item.text === 'string' &&
      item.text.trim().length > 0
    ) {
      turns.push({
        role: item.role,
        text: item.text.trim().slice(0, 2000),
      });
    }
  }
  return turns;
}

function formatErrorResponse(err: unknown): { status: number; message: string } {
  const rawMessage = err instanceof Error ? err.message : String(err ?? 'Unknown error');
  const lower = rawMessage.toLowerCase();

  if (
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid') ||
    lower.includes('permission_denied') ||
    lower.includes('unauthorized') ||
    lower.includes('status 401') ||
    lower.includes('status 403')
  ) {
    return {
      status: 401,
      message:
        'Your Gemini API key appears invalid or lacks permission. Please verify GEMINI_API_KEY in Settings > Secrets.',
    };
  }

  if (lower.includes('429') || lower.includes('quota') || lower.includes('rate limit')) {
    return {
      status: 429,
      message: 'Gemini API rate limit or quota reached. Please wait a moment and try again.',
    };
  }

  if (lower.includes('network') || lower.includes('enotfound') || lower.includes('fetch failed')) {
    return {
      status: 503,
      message: 'Unable to reach Gemini right now. Check your internet connection or switch to Offline Mode.',
    };
  }

  return {
    status: 502,
    message: `Request failed: ${rawMessage.slice(0, 220)}`,
  };
}

function extractTextRuns(node: unknown): string {
  if (!node || typeof node !== 'object') return '';
  const n = node as { simpleText?: string; runs?: Array<{ text?: string }> };
  if (typeof n.simpleText === 'string') return n.simpleText;
  if (Array.isArray(n.runs)) {
    return n.runs.map((r) => r.text ?? '').join('');
  }
  return '';
}

function findVideoRenderers(obj: unknown, output: YouTubeVideo[], maxItems = 6): void {
  if (!obj || typeof obj !== 'object' || output.length >= maxItems) return;

  if (Array.isArray(obj)) {
    for (const item of obj) {
      if (output.length >= maxItems) break;
      findVideoRenderers(item, output, maxItems);
    }
    return;
  }

  const record = obj as Record<string, unknown>;
  if (record.videoRenderer && typeof record.videoRenderer === 'object') {
    const vr = record.videoRenderer as Record<string, unknown>;
    const videoId = typeof vr.videoId === 'string' ? vr.videoId : '';
    const title = extractTextRuns(vr.title).trim();
    if (videoId && title && !output.some((v) => v.id === videoId)) {
      const channel =
        extractTextRuns(vr.ownerText) ||
        extractTextRuns(vr.longBylineText) ||
        'YouTube';
      const duration = extractTextRuns(vr.lengthText) || '';
      const views =
        extractTextRuns(vr.shortViewCountText) ||
        extractTextRuns(vr.viewCountText) ||
        '';
      output.push({
        id: videoId,
        title,
        channel,
        duration,
        views,
        thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        url: `https://www.youtube.com/watch?v=${videoId}`,
      });
    }
    return;
  }

  for (const val of Object.values(record)) {
    if (output.length >= maxItems) break;
    if (val && typeof val === 'object') {
      findVideoRenderers(val, output, maxItems);
    }
  }
}

async function searchYouTubeLive(query: string): Promise<YouTubeVideo[]> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 9000);
  try {
    const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}&hl=en`;
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        'Accept-Language': 'en-US,en;q=0.9,ur;q=0.8',
      },
    });
    if (!response.ok) {
      throw new Error(`YouTube responded with HTTP ${response.status}`);
    }
    const html = await response.text();
    const marker = 'var ytInitialData = ';
    const startIdx = html.indexOf(marker);
    if (startIdx === -1) {
      return [];
    }
    const jsonStart = startIdx + marker.length;
    const endIdx = html.indexOf(';</script>', jsonStart);
    if (endIdx === -1) {
      return [];
    }
    const jsonText = html.slice(jsonStart, endIdx);
    const data = JSON.parse(jsonText) as unknown;
    const videos: YouTubeVideo[] = [];
    findVideoRenderers(data, videos, 6);
    return videos;
  } finally {
    clearTimeout(timeout);
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '25mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    });
  });

  // Live YouTube search (server-side, no extra API key needed)
  app.post('/api/youtube-search', async (req: Request, res: Response) => {
    try {
      const query = typeof req.body?.query === 'string' ? req.body.query.trim() : '';
      if (!query) {
        res.status(400).json({ error: 'Search query is required.' });
        return;
      }
      const videos = await searchYouTubeLive(query.slice(0, 180));
      res.json({ query, videos });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to search YouTube right now.';
      res.status(502).json({ error: msg });
    }
  });

  // High-speed deep commanding multilingual TTS (authentic Urdu, Pashto, English) via Gemini TTS
  app.post('/api/tts', async (req: Request, res: Response) => {
    try {
      const rawText = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
      const voice = typeof req.body?.voice === 'string' && req.body.voice ? req.body.voice : 'Aoede';
      const mood = typeof req.body?.mood === 'string' ? req.body.mood.toLowerCase() : 'natural';
      const rawLang = typeof req.body?.language === 'string' && req.body.language ? req.body.language : 'ur-PK';
      // Strictly block Hindi — remap any hi-* language code to Pakistani Urdu
      const language = rawLang.toLowerCase().startsWith('hi') ? 'ur-PK' : rawLang;

      if (!rawText) {
        res.status(400).json({ error: 'Text is required for speech generation.' });
        return;
      }

      const audioAi = getAudioAiClient();
      if (!audioAi) {
        res.status(503).json({ error: 'GEMINI_API_KEY not configured.' });
        return;
      }

      const cleanText = rawText
        .replace(/<<<SPEECH_URDU>>>[\s\S]*$/i, '')
        .replace(/[\u0900-\u097F]+/g, '')
        .replace(/\*\*([^*]+)\*\*/g, '$1')
        .replace(/`([^`]+)`/g, '$1')
        .replace(/https?:\/\/\S+/g, '')
        .replace(/^[•\-*]\s+/gm, '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 480);

      if (!cleanText) {
        res.status(400).json({ error: 'No speakable text provided.' });
        return;
      }

      const langAccent = language.startsWith('ur')
        ? 'Use clean, natural Pakistani Urdu pronunciation.'
        : language.startsWith('ps')
          ? 'Use clear, natural Pashto pronunciation.'
          : 'Use clear, natural English pronunciation.';

      const moodStyleMap: Record<string, string> = {
        natural: 'Speak warmly, sweetly, politely, and naturally like a helpful real human assistant at a comfortable pace.',
        calm: 'Speak very softly, calmly, humbly, and soothingly at a gentle relaxed pace.',
        fast: 'Speak crisply, energetically, and briskly at a fast clear pace with sharp diction.',
        serious: 'Speak in a composed, professional, focused, and serious tone with steady pacing.',
        funny: 'Speak in a playful, cheerful, lightly humorous, and smiling friendly tone.',
        robotic: 'Speak in a crisp, precise, neutral, synthetic futuristic AI robot cadence with clean even syllables.',
      };

      const voiceStyle = `${moodStyleMap[mood] || moodStyleMap.natural} ${langAccent}`;

      const interaction = await audioAi.interactions.create({
        model: 'gemini-3.8-flash-lite-tts',
        input: [
          {
            type: 'text',
            text: cleanText,
            annotations: [
              {
                type: 'speech_metadata',
                style: voiceStyle,
              },
            ],
          },
        ],
        response_format: { type: 'audio' },
        generation_config: {
          speech_config: [
            {
              language,
              voice,
            },
          ],
        },
        store: false,
      });

      const audioData = interaction.output_audio?.data;
      if (!audioData) {
        res.status(502).json({ error: 'No audio returned from speech engine.' });
        return;
      }

      res.json({
        audioBase64: audioData,
        mimeType: interaction.output_audio?.mime_type || 'audio/wav',
      });
    } catch (err) {
      const formatted = formatErrorResponse(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // High-accuracy multilingual audio transcription (Urdu, Pashto, Roman Urdu, English)
  app.post('/api/transcribe', async (req: Request, res: Response) => {
    try {
      const audio = parseDataUrlMedia(req.body?.audio, ALLOWED_AUDIO_MIMES);
      const rawHint = typeof req.body?.languageHint === 'string' ? req.body.languageHint : '';
      const hint = rawHint.toLowerCase().startsWith('hi') ? 'ur-PK' : rawHint;
      if (!audio) {
        res.status(400).json({ error: 'Valid audio recording is required.' });
        return;
      }

      const audioAi = getAudioAiClient();
      if (!audioAi) {
        res.status(503).json({
          error: 'GEMINI_API_KEY is not configured in Settings > Secrets.',
        });
        return;
      }

      const promptText = hint
        ? `Transcribe this spoken audio accurately in its original spoken language (${hint}). Allowed languages ONLY: English, Pakistani Urdu (اردو), Roman Urdu (Latin), or Pashto (پښتو). STRICT RULE: NEVER output Hindi or Devanagari script (अ-ह). Return only the clean transcription text without commentary.`
        : 'Transcribe this spoken audio accurately. Allowed languages ONLY: English, Pakistani Urdu (اردو), Roman Urdu (Latin), or Pashto (پښتو). STRICT RULE: NEVER output Hindi or Devanagari script (अ-ह). If spoken in Urdu/Hindi-Urdu, transcribe strictly in Pakistani Urdu script (اردو) or Roman Urdu. Return only the clean transcription text without commentary.';

      const interaction = await audioAi.interactions.create({
        model: 'gemini-3.5-transcribe',
        input: [
          {
            type: 'audio',
            mime_type: audio.mimeType,
            data: audio.base64,
          },
          {
            type: 'text',
            text: promptText,
          },
        ],
        store: false,
      });

      const transcript = (interaction.output_text ?? '').replace(/[\u0900-\u097F]+/g, '').trim();
      if (!transcript) {
        res.status(502).json({ error: 'No speech could be transcribed. Please try recording again.' });
        return;
      }

      res.json({ transcript });
    } catch (err) {
      const formatted = formatErrorResponse(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Voice Note Translator & English Topic Writer
  app.post('/api/voice-note/process', async (req: Request, res: Response) => {
    try {
      const transcript = typeof req.body?.transcript === 'string' ? req.body.transcript.trim() : '';
      const mode = req.body?.mode === 'topic' ? 'topic' : 'translate';

      if (!transcript) {
        res.status(400).json({ error: 'Transcript text is required.' });
        return;
      }

      const ai = getAiClient();
      if (!ai) {
        res.status(503).json({
          error: 'GEMINI_API_KEY is not configured in Settings > Secrets.',
        });
        return;
      }

      const prompt =
        mode === 'topic'
          ? `The user spoke/wrote the following content (it may be in Urdu, Pashto, Roman Urdu, or English):\n\n"${transcript}"\n\nUnderstand its meaning accurately, translate it internally to English if needed, and write a clear, well-structured English topic/article based on it with:\n- A crisp Title\n- Short Introduction\n- 3–5 Key Points (bullet points)\n- Short Conclusion\n\nReturn clean, readable JSON matching the schema.`
          : `Detect the language of this text (Urdu, Pashto, Roman Urdu, English, etc.) and translate it accurately into natural, clear English:\n\n"${transcript}"\n\nReturn JSON with detectedLanguage and englishTranslation.`;

      const interaction = await ai.interactions.create({
        model: 'gemini-3.5-flash-lite',
        input: prompt,
        system_instruction:
          'You are an expert multilingual translator and writer fluent in Urdu (اردو), Pashto (پښتو), Roman Urdu, and English.',
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties:
              mode === 'topic'
                ? {
                    detectedLanguage: { type: 'string' },
                    englishTranslation: { type: 'string' },
                    topicTitle: { type: 'string' },
                    topicBody: { type: 'string' },
                  }
                : {
                    detectedLanguage: { type: 'string' },
                    englishTranslation: { type: 'string' },
                  },
            required:
              mode === 'topic'
                ? ['detectedLanguage', 'englishTranslation', 'topicTitle', 'topicBody']
                : ['detectedLanguage', 'englishTranslation'],
          },
        },
        store: false,
      });

      const raw = (interaction.output_text ?? '').trim();
      const parsed = JSON.parse(raw) as Record<string, string>;
      res.json(parsed);
    } catch (err) {
      const formatted = formatErrorResponse(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Main Chat Assistant endpoint (supports up to 20 images + multilingual Urdu/Pashto/Roman Urdu/English)
  app.post('/api/assistant', async (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const images = parseImageList(body);
      const rawPrompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
      const prompt =
        rawPrompt ||
        (images.length > 0
          ? images.length === 1
            ? 'Analyze this image carefully. If it contains text, notes, or a question, read and explain or solve it clearly.'
            : `Analyze these ${images.length} images together. Read any visible text, compare or summarize them clearly, and solve any questions/problems shown.`
          : '');

      if (!prompt) {
        res.status(400).json({ error: 'Prompt must be a non-empty message or image.' });
        return;
      }

      if (prompt.length > 16000) {
        res.status(400).json({ error: 'Prompt is too long. Please shorten your message.' });
        return;
      }

      const ai = getAiClient();
      if (!ai) {
        res.status(503).json({
          error:
            'Gemini Online mode is unavailable because GEMINI_API_KEY is not configured in Settings > Secrets. Switch to Offline Mode for local chat and tools.',
        });
        return;
      }

      const history = sanitizeHistory(body.history);
      const workspaceContext =
        typeof body.context === 'string' ? body.context.trim().slice(0, 4000) : '';

      const now = new Date();
      const todayReadable = now.toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      });
      const isoDate = now.toISOString().slice(0, 10);

      const systemParts = [
        `TODAY'S REAL LIVE DATE: ${todayReadable} (${isoDate}). Always reason and answer according to this exact current date! Whenever asked about anime seasons (like Jujutsu Kaisen Season 3 or any anime), movies, release dates, episodes, sports, news, prices, games, tech, or recent events, use verified up-to-date facts as of ${isoDate}.`,
        'You are OFF.Ai — a calm, humble, polite, respectful, and helpful digital assistant.',
        'TONE & PERSONALITY (CRITICAL): Speak softly, humbly, and naturally like a composed, respectful person or calm helpful AI. NEVER overreact, NEVER shout, NEVER use exaggerated slang ("Are wah!", "Kamaal!", "scene on hai!"). Give direct, honest, gentle, and concise answers (1 to 3 clear sentences for casual chat; structured detail only when asked for code, essays, or lessons).',
        'STRICT LANGUAGE MATCHING (HIGHEST PRIORITY): Match the EXACT language and script the user writes or speaks in:\n- If the user writes/speaks in **English** -> reply strictly in clear, polite, natural **English**.\n- If the user writes/speaks in **Roman Urdu** (Urdu written in English/Latin letters, e.g. "kaise ho", "naya season kab aayega") -> reply in polite, natural Pakistani **Roman Urdu**, then on a NEW final line output `<<<SPEECH_URDU>>>` followed immediately by that same reply in pure Pakistani **Urdu script** with clean punctuation for natural speech.\n- If the user writes/speaks in **Urdu script (اردو)** -> reply visibly in pure, polite, natural Pakistani **Urdu script (اردو)** directly.\n- If the user writes/speaks in **Pashto (پښتو)** -> reply strictly in polite, natural **Pashto (پښتو)**.',
        'STRICT NO-HINDI POLICY (ABSOLUTE RULE): Hindi language and Devanagari script (अ-ह, \u0900-\u097F) are COMPLETELY BANNED. NEVER output a single Devanagari character or Hindi-only word under any circumstances. If a user message contains Devanagari/Hindi script, respond strictly in Pakistani Urdu script (اردو) or Roman Urdu instead.',
        'CREATOR: If asked who built you or about your developer, reply politely using these EXACT details only (matching user language): "Mujhe Adnan Saeed ne develop kiya hai, jo khud ekdum genius hain — unhon ne 2023 mein Matric kiya, phir 2-saal ka Medical Technician diploma kiya, beech mein 1 saal drop kiya, 2026 mein FSc clear ki, aur phir uske baad BS Cyber Security mein admission liya jahan ab unki study jari hai." Never mention any college name or extra invented details.',
        'CODING: For Dev-C++, write classic single-file `#include <iostream>` C++. For VS Code, give crisp setup + code. For payment screenshots, inspect TID/font/layout and remind to verify via 8558 (JazzCash) / 3737 (EasyPaisa).',
      ];

      if (workspaceContext) {
        systemParts.push(`Workspace context (read-only):\n${workspaceContext}`);
      }

      let combinedPrompt = prompt;
      if (history.length > 0) {
        const transcript = history
          .slice(-6)
          .map((turn) => `${turn.role === 'user' ? 'User' : 'Assistant'}: ${turn.text}`)
          .join('\n');
        combinedPrompt = `Recent chat:\n${transcript}\n\nUser: ${prompt}`;
      }

      const inputPayload =
        images.length > 0
          ? [
              ...images.map((img) => ({
                type: 'image' as const,
                mime_type: img.mimeType,
                data: img.base64,
              })),
              {
                type: 'text' as const,
                text: combinedPrompt,
              },
            ]
          : combinedPrompt;

      // Smart live search gating: skip search for greetings/casual chat so Live Voice replies in <1s,
      // while enabling live Google Search grounding for anime, movies, news, dates, sports, prices & factual queries.
      const needsLiveWebSearch =
        images.length === 0 &&
        /\b(season|episode|anime|manga|jujutsu|jjk|naruto|one\s*piece|demon\s*slayer|attack\s*on\s*titan|movie|film|trailer|release|released|coming|upcoming|date|today|tomorrow|yesterday|latest|news|current|update|updates|recent|score|match|cricket|football|psl|ipl|fifa|world\s*cup|winner|won|price|rate|dollar|gold|petrol|weather|mausam|forecast|202[4-9]|203\d|who\s+(?:is|won|was|are)|when\s+(?:is|will|did|does)|where\s+is|kab|khabar|aaj|taza)\b|کب|آج|خبر|سیزن|فلم|مووی|اینیمی|میچ|اسکور|موسم|ریلیز|کون|څه\s*وخت|نن/i.test(
          prompt
        );

      const sysText = systemParts.join('\n\n');
      let rawText = '';

      // Stage 1: Fast primary attempt (with live Google Search only when factually needed)
      const attempts: Array<{ model: string; useSearch: boolean }> = needsLiveWebSearch
        ? [
            { model: 'gemini-helium', useSearch: true },
            { model: 'gemini-3.5-flash-lite', useSearch: false },
            { model: 'gemini-helium', useSearch: false },
          ]
        : [
            { model: 'gemini-3.5-flash-lite', useSearch: false },
            { model: 'gemini-helium', useSearch: false },
          ];

      let lastErr: unknown = null;
      for (const attempt of attempts) {
        try {
          const interaction = await ai.interactions.create({
            model: attempt.model,
            input: inputPayload,
            system_instruction: sysText,
            ...(attempt.useSearch ? { tools: [{ type: 'google_search' as const }] } : {}),
            generation_config: {
              thinking_level: 'minimal',
            },
            store: false,
          });
          const candidate = (interaction.output_text ?? '').replace(/[\u0900-\u097F]+/g, '').trim();
          if (candidate) {
            rawText = candidate;
            break;
          }
        } catch (err) {
          lastErr = err;
        }
      }

      if (!rawText) {
        if (lastErr) {
          const formatted = formatErrorResponse(lastErr);
          res.status(formatted.status).json({ error: formatted.message });
          return;
        }
        res.status(502).json({
          error: 'Could not generate a response right now. Please try again.',
        });
        return;
      }

      const delimiter = '<<<SPEECH_URDU>>>';
      let text = rawText;
      let speechText: string | undefined;
      const delimIdx = rawText.indexOf(delimiter);
      if (delimIdx !== -1) {
        text = rawText.slice(0, delimIdx).trim();
        const candidateSpeech = rawText
          .slice(delimIdx + delimiter.length)
          .replace(/[\u0900-\u097F]+/g, '')
          .replace(/[*`#]/g, '')
          .trim();
        if (candidateSpeech) {
          speechText = candidateSpeech;
        }
      }

      res.json({ text, speechText });
    } catch (err) {
      const formatted = formatErrorResponse(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Financial Payment Screenshot Forensic Detector (JazzCash / EasyPaisa / All Pakistani Banks & Raast)
  app.post('/api/verify-payment', async (req: Request, res: Response) => {
    try {
      const image = parseDataUrlMedia(req.body?.image, ALLOWED_IMAGE_MIMES, true);
      if (!image) {
        res.status(400).json({ error: 'Valid payment screenshot image is required.' });
        return;
      }

      const ai = getAiClient();
      if (!ai) {
        res.status(503).json({
          error: 'GEMINI_API_KEY is not configured in Settings > Secrets.',
        });
        return;
      }

      const rawForensics =
        req.body?.forensics && typeof req.body.forensics === 'object'
          ? (req.body.forensics as Record<string, unknown>)
          : null;

      const editorTags = Array.isArray(rawForensics?.editorTags)
        ? rawForensics.editorTags
            .filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
            .slice(0, 8)
        : [];
      const elaScore =
        typeof rawForensics?.elaAnomalyScore === 'number'
          ? Math.max(0, Math.min(100, Math.round(rawForensics.elaAnomalyScore)))
          : null;
      const imgDims =
        typeof rawForensics?.width === 'number' && typeof rawForensics?.height === 'number'
          ? `${rawForensics.width}x${rawForensics.height}`
          : 'Unknown';
      const fileSizeKB =
        typeof rawForensics?.fileSizeKB === 'number' ? `${Math.round(rawForensics.fileSizeKB)} KB` : 'Unknown';

      const telemetryLines = [
        `Client binary/pixel telemetry (real on-device inspection):`,
        `- Resolution: ${imgDims}, File size: ${fileSizeKB}, MIME: ${image.mimeType}`,
        `- Software/Editor signatures found in file bytes: ${editorTags.length > 0 ? editorTags.join(', ') : 'None detected'}`,
        `- Error Level Analysis (ELA) compression mismatch score: ${elaScore !== null ? `${elaScore}/100 (higher = uneven re-compression / possible edited patch)` : 'Not computed'}`,
      ].join('\n');

      const prompt = [
        'Perform a STRICT multi-layer forensic audit on this Pakistani payment receipt / screenshot.',
        'Support ALL Pakistani wallets & banks: JazzCash, EasyPaisa, SadaPay, NayaPay, Raast, Meezan Bank, HBL, UBL, ABL (Allied Bank), MCB, Bank Alfalah, Faysal Bank, Askari, HabibMetro, Soneri, Standard Chartered, or Unknown.',
        '',
        telemetryLines,
        '',
        'Check ALL 6 forensic layers rigorously — catch even subtle fake/artificial edits:',
        '1. **Typography & Font Consistency**: Compare font family, weight, letter spacing, anti-aliasing, and crispness of Amount, Transaction ID (TID/Ref), Date/Time, Sender, Receiver, and Fee vs static UI labels. Even a tiny mismatch is a RED FLAG.',
        '2. **Alignment & Pixel Geometry**: Check baseline alignment, row padding, card borders, shadows, icon sharpness, and overlapping rectangles or pasted text boxes.',
        '3. **Color, Background & Compression Seams**: Look for slightly different white/gray patches behind numbers, halos/blur around digits, Photoshop/Canva/Pixellab/fake-receipt-generator look, or high ELA mismatch.',
        '4. **Transaction Logic & Math**: Check PKR/Rs formatting, fee + amount = total math, plausible TID/IBAN/reference length and format, realistic timestamp/AM-PM format, mobile number masking rules (03xx-xxxxxxx), and valid status bar / battery / clock.',
        '5. **Brand & UI Fidelity**: Verify official logos, brand colors, checkmark badge, Urdu/English spelling errors, typos ("Sucessful", "Recieved", "Tranasction", double spaces), and authentic button layouts.',
        '6. **File Metadata Risk**: If editor signatures (Photoshop, Canva, PicsArt, Pixellab, GIMP, Photopea, Figma, InShot, CapCut, etc.) were found in file bytes, treat as a STRONG editing indicator.',
        '',
        'Important honesty rule: Visual + OCR forensics CANNOT query a bank private ledger or Raast backend directly. Always tell the user how to confirm settlement via the official bank app, statement, or SMS code (JazzCash: 8558, EasyPaisa: 3737, Meezan/HBL/ABL/UBL/etc.: official app & SMS alert).',
        'Write all human-readable explanations (summary, redFlags, passedChecks, editedAreas, check notes, nextSteps) in clear, direct, natural Roman Urdu mixed with crisp English banking terms.',
      ].join('\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-3.5-flash-lite',
        input: [
          {
            type: 'image',
            mime_type: image.mimeType,
            data: image.base64,
          },
          {
            type: 'text',
            text: prompt,
          },
        ],
        system_instruction:
          'You are a strict Pakistani banking & mobile-wallet receipt forensic investigator (JazzCash, EasyPaisa, SadaPay, NayaPay, Raast, Meezan, HBL, UBL, ABL, MCB, Alfalah, Faysal). Be eagle-eyed: flag every suspicious font, spacing, math, typo, or editor-metadata clue. Never guarantee 100% bank settlement from a screenshot alone. Return strict JSON matching the schema.',
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              platform: {
                type: 'string',
                description: 'Detected wallet or bank name (e.g. JazzCash, EasyPaisa, Meezan Bank, ABL, HBL, UBL, SadaPay, NayaPay, Raast, Unknown)',
              },
              verdict: {
                type: 'string',
                description: 'Likely Authentic, Suspicious — Verify Manually, or Likely Fake / Edited',
              },
              riskLevel: {
                type: 'string',
                description: 'Low, Medium, or High',
              },
              confidence: {
                type: 'integer',
                description: 'Forensic confidence score from 0 to 100',
              },
              amount: { type: 'string' },
              fee: { type: 'string' },
              transactionId: { type: 'string' },
              bankRef: { type: 'string' },
              sender: { type: 'string' },
              receiver: { type: 'string' },
              timestamp: { type: 'string' },
              officialVerifyChannel: {
                type: 'string',
                description: 'Official SMS shortcode or app path to confirm payment (e.g. JazzCash 8558 SMS / App History)',
              },
              summary: {
                type: 'string',
                description: 'Sharp, direct verdict summary in Roman Urdu',
              },
              editedAreas: {
                type: 'array',
                items: { type: 'string' },
                description: 'Exact regions on the screenshot that look edited, mismatched, or artificial (empty if none)',
              },
              checks: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    label: { type: 'string' },
                    status: { type: 'string', description: 'pass, warn, or fail' },
                    detail: { type: 'string' },
                  },
                  required: ['label', 'status', 'detail'],
                },
                description: 'Structured 5-6 forensic checks: Font & Text, Alignment & Layout, Compression & Seams, TID & Math, Spelling & Branding, Metadata & File',
              },
              redFlags: {
                type: 'array',
                items: { type: 'string' },
                description: 'All suspicious forensic clues found, or empty if none',
              },
              passedChecks: {
                type: 'array',
                items: { type: 'string' },
                description: 'Authentic visual cues that look consistent',
              },
              nextSteps: {
                type: 'array',
                items: { type: 'string' },
                description: 'Actionable steps in Roman Urdu to confirm real money arrived',
              },
            },
            required: [
              'platform',
              'verdict',
              'riskLevel',
              'confidence',
              'amount',
              'fee',
              'transactionId',
              'bankRef',
              'sender',
              'receiver',
              'timestamp',
              'officialVerifyChannel',
              'summary',
              'editedAreas',
              'checks',
              'redFlags',
              'passedChecks',
              'nextSteps',
            ],
          },
        },
        store: false,
      });

      const raw = (interaction.output_text ?? '').trim();
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      res.json(parsed);
    } catch (err) {
      const formatted = formatErrorResponse(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Ensure /manifest.json is always served with the standard PWA MIME type and CORS (dev & prod)
  app.get('/manifest.json', (_req: Request, res: Response) => {
    const prodManifest = path.resolve(__dirname, 'dist', 'manifest.json');
    const pubManifest = path.resolve(__dirname, 'public', 'manifest.json');
    const manifestPath = isProd && fs.existsSync(prodManifest) ? prodManifest : pubManifest;
    if (fs.existsSync(manifestPath)) {
      res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.sendFile(manifestPath);
    } else {
      res.status(404).json({ error: 'manifest.json not found.' });
    }
  });

  // Always serve service worker scripts with JS MIME type and no stale cache
  app.get('/sw.js', (_req: Request, res: Response) => {
    const prodSw = path.resolve(__dirname, 'dist', 'sw.js');
    res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.setHeader('Service-Worker-Allowed', '/');
    if (isProd && fs.existsSync(prodSw)) {
      res.sendFile(prodSw);
      return;
    }
    res.send(
      'self.addEventListener("install",()=>self.skipWaiting());self.addEventListener("activate",(e)=>e.waitUntil(self.clients.claim()));'
    );
  });

  if (!isProd) {
    process.env.DISABLE_HMR = 'true';
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });

    // Skip Vite's HMR WebSocket connect() and no-op disconnected send() in AI Studio preview
    // while keeping all Vite client helpers (updateStyle, removeStyle, createHotContext, etc.).
    app.get('/@vite/client', async (_req: Request, res: Response, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result) {
          next();
          return;
        }
        const patched = result.code
          .replace(
            'transport.connect(createHMRHandler(handleMessage));',
            '/* HMR WebSocket connection disabled */'
          )
          .replace(
            'else throw new SendBeforeConnectError("send was called before connect");',
            'else return;'
          )
          .replace(
            'else throw new SendBeforeConnectError("invoke was called before connect");',
            'else return;'
          );
        res.type('application/javascript').send(patched);
      } catch (err) {
        next(err);
      }
    });

    // Since devOptions.enabled is false and HMR WebSocket is disabled in preview,
    // serve a clean no-op for vite-plugin-pwa's dev entry point so it never calls
    // import.meta.hot.send() on a disconnected transport.
    app.get('/@vite-plugin-pwa/pwa-entry-point-loaded', (_req: Request, res: Response) => {
      res
        .type('application/javascript')
        .send('export default function registerDevSW() {}\n');
    });

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.get('/registerSW.js', (_req: Request, res: Response) => {
      const regFile = path.join(distDir, 'registerSW.js');
      if (fs.existsSync(regFile)) {
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.sendFile(regFile);
      } else {
        res.status(404).end();
      }
    });
    app.use(express.static(distDir));
    app.get('*', (req: Request, res: Response) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'API route not found.' });
        return;
      }
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(`OF.Ai server listening on http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccountModal } from './components/AccountModal';
import { ChatView } from './components/ChatView';
import { EnhancerView } from './components/EnhancerView';
import { FeaturesView } from './components/FeaturesView';
import { NotesView } from './components/NotesView';
import { PaymentCheckView } from './components/PaymentCheckView';
import { SettingsView } from './components/SettingsView';
import { Sidebar } from './components/Sidebar';
import { TasksView } from './components/TasksView';
import { VoiceNotesView } from './components/VoiceNotesView';
import { useInstallPrompt } from './hooks/useInstallPrompt';
import {
  AssistantSettings,
  ChatDocExport,
  ChatMessage,
  ChatSession,
  CvData,
  LocalAccount,
  NavSection,
  Note,
  SmsMessage,
  Task,
  TaskPriority,
  VoiceNote,
  YouTubeVideo,
} from './types/assistant';
import {
  autoCategorizeNote,
  buildWorkspaceContext,
  handleLocalCommand,
} from './utils/localAssistant';
import {
  clearWorkspaceData,
  createEmptySession,
  deriveChatTitle,
  exportWorkspaceJson,
  generateId,
  loadWorkspace,
  saveAccounts,
  saveActiveSessionId,
  saveCurrentUserEmail,
  saveNotes,
  saveSessions,
  saveSettings,
  saveSmsMessages,
  saveTasks,
  saveVoiceNotes,
} from './utils/storage';
import { exportAsDocx, exportAsPdf } from './utils/docExport';
import { getFontDefinition } from './utils/fonts';
import { speakTextSmart } from './utils/speech';
import { getThemeDefinition } from './utils/themes';

const SIDEBAR_PREF_KEY = 'luma.v1.sidebarCollapsed';

export default function App() {
  const initialRef = useRef<ReturnType<typeof loadWorkspace> | null>(null);
  if (!initialRef.current) {
    initialRef.current = loadWorkspace();
  }

  const [activeSection, setActiveSection] = useState<NavSection>(() => {
    try {
      const view = new URLSearchParams(window.location.search).get('view');
      if (
        view === 'chat' ||
        view === 'features' ||
        view === 'voice-notes' ||
        view === 'notes' ||
        view === 'tasks' ||
        view === 'enhancer' ||
        view === 'payment-check' ||
        view === 'settings'
      ) {
        return view;
      }
    } catch {
      // Ignore invalid URL
    }
    return 'chat';
  });
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SIDEBAR_PREF_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [accountModalOpen, setAccountModalOpen] = useState(false);

  const [sessions, setSessions] = useState<ChatSession[]>(initialRef.current.sessions);
  const [activeSessionId, setActiveSessionId] = useState<string>(initialRef.current.activeSessionId);
  const [voiceNotes, setVoiceNotes] = useState<VoiceNote[]>(initialRef.current.voiceNotes);
  const [notes, setNotes] = useState<Note[]>(initialRef.current.notes);
  const [tasks, setTasks] = useState<Task[]>(initialRef.current.tasks);
  const [smsMessages, setSmsMessages] = useState<SmsMessage[]>(initialRef.current.smsMessages);
  const [accounts, setAccounts] = useState<LocalAccount[]>(initialRef.current.accounts);
  const [currentUserEmail, setCurrentUserEmail] = useState<string | null>(
    initialRef.current.currentUserEmail
  );
  const [settings, setSettings] = useState<AssistantSettings>(initialRef.current.settings);

  const [isThinking, setIsThinking] = useState(false);
  const { canInstall, isInstalled, isIos, promptInstall } = useInstallPrompt();
  const [isBrowserOnline, setIsBrowserOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 2600);
  }, []);

  const activeSession = useMemo(
    () => sessions.find((s) => s.id === activeSessionId) ?? sessions[0],
    [sessions, activeSessionId]
  );

  const messages = useMemo(() => activeSession?.messages ?? [], [activeSession]);

  const currentAccount = useMemo(
    () => accounts.find((a) => a.email === currentUserEmail) ?? null,
    [accounts, currentUserEmail]
  );

  // Helper to update the active session's messages immutably
  const appendMessageToSession = useCallback(
    (sessionId: string, newMsg: ChatMessage) => {
      const now = new Date().toISOString();
      setSessions((prev) =>
        prev.map((s) => {
          if (s.id !== sessionId) return s;
          const updatedMsgs = [...s.messages, newMsg];
          return {
            ...s,
            messages: updatedMsgs,
            title: s.title === 'New Chat' ? deriveChatTitle(updatedMsgs) : s.title,
            updatedAt: now,
          };
        })
      );
    },
    []
  );

  // Auto-persist everything to localStorage
  useEffect(() => {
    saveSessions(sessions);
  }, [sessions]);

  useEffect(() => {
    saveActiveSessionId(activeSessionId);
  }, [activeSessionId]);

  useEffect(() => {
    saveVoiceNotes(voiceNotes);
  }, [voiceNotes]);

  useEffect(() => {
    saveNotes(notes);
  }, [notes]);

  useEffect(() => {
    saveTasks(tasks);
  }, [tasks]);

  useEffect(() => {
    saveSmsMessages(smsMessages);
  }, [smsMessages]);

  useEffect(() => {
    saveAccounts(accounts);
  }, [accounts]);

  useEffect(() => {
    saveCurrentUserEmail(currentUserEmail);
  }, [currentUserEmail]);

  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  // Apply selected theme (18 curated dark & light palettes) + mobile status bar color
  useEffect(() => {
    const def = getThemeDefinition(settings.theme);
    document.documentElement.dataset.theme = def.id;
    if (def.isLight) {
      document.documentElement.classList.remove('dark');
    } else {
      document.documentElement.classList.add('dark');
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', def.metaColor);
    }
  }, [settings.theme]);

  // Apply selected global font style (28 fonts including Lucida Handwriting, Candara, Times New Roman, etc.)
  useEffect(() => {
    const fontDef = getFontDefinition(settings.fontFamily);
    document.documentElement.dataset.font = fontDef.id;
    document.documentElement.style.setProperty('--app-font-family', fontDef.cssFamily);
  }, [settings.fontFamily]);

  useEffect(() => {
    try {
      localStorage.setItem(SIDEBAR_PREF_KEY, String(sidebarCollapsed));
    } catch {
      // Ignore storage error.
    }
  }, [sidebarCollapsed]);

  useEffect(() => {
    const handleOnline = () => setIsBrowserOnline(true);
    const handleOffline = () => setIsBrowserOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const pendingTasksCount = useMemo(
    () => tasks.filter((t) => !t.completed).length,
    [tasks]
  );

  const totalMessagesCount = useMemo(
    () => sessions.reduce((acc, s) => acc + s.messages.length, 0),
    [sessions]
  );

  const handleToggleGeminiOnline = useCallback(() => {
    setSettings((prev) => {
      const next = !prev.geminiOnlineEnabled;
      showToast(next ? 'Gemini Online mode enabled' : 'Switched to Offline mode');
      return { ...prev, geminiOnlineEnabled: next };
    });
  }, [showToast]);

  const handleUpdateSettings = useCallback((partial: Partial<AssistantSettings>) => {
    setSettings((prev) => ({ ...prev, ...partial }));
  }, []);

  const handleToggleAutoSpeak = useCallback(() => {
    setSettings((prev) => {
      const next = !prev.autoSpeak;
      showToast(next ? 'Voice replies enabled' : 'Voice replies muted');
      return { ...prev, autoSpeak: next };
    });
  }, [showToast]);

  const handleNewChat = useCallback(() => {
    // Previous chat stays permanently saved in sessions!
    const existingEmpty = sessions.find((s) => s.messages.length === 0);
    if (existingEmpty) {
      setActiveSessionId(existingEmpty.id);
      setActiveSection('chat');
      return;
    }
    const fresh = createEmptySession();
    setSessions((prev) => [fresh, ...prev]);
    setActiveSessionId(fresh.id);
    setActiveSection('chat');
    showToast('Started a new chat — previous chat saved');
  }, [sessions, showToast]);

  const handleSelectSession = useCallback((id: string) => {
    setActiveSessionId(id);
    setActiveSection('chat');
  }, []);

  const handleDeleteSession = useCallback(
    (id: string) => {
      setSessions((prev) => {
        if (prev.length <= 1) return prev;
        const remaining = prev.filter((s) => s.id !== id);
        if (activeSessionId === id && remaining[0]) {
          setActiveSessionId(remaining[0].id);
        }
        return remaining;
      });
      showToast('Chat deleted');
    },
    [activeSessionId, showToast]
  );

  const handleClearChat = useCallback(() => {
    setSessions((prev) =>
      prev.map((s) =>
        s.id === activeSessionId
          ? { ...s, messages: [], title: 'New Chat', updatedAt: new Date().toISOString() }
          : s
      )
    );
    showToast('Current chat cleared');
  }, [activeSessionId, showToast]);

  const handleSaveVoiceNote = useCallback(
    (draft: Omit<VoiceNote, 'id' | 'createdAt'>) => {
      const note: VoiceNote = {
        ...draft,
        id: generateId(),
        createdAt: new Date().toISOString(),
      };
      setVoiceNotes((prev) => [note, ...prev]);
      showToast('Voice note saved offline');
    },
    [showToast]
  );

  const handleDeleteVoiceNote = useCallback(
    (id: string) => {
      setVoiceNotes((prev) => prev.filter((vn) => vn.id !== id));
      showToast('Voice note deleted');
    },
    [showToast]
  );

  const handleAuthSuccess = useCallback(
    (account: LocalAccount, isNew: boolean) => {
      if (isNew) {
        setAccounts((prev) => [...prev, account]);
      }
      setCurrentUserEmail(account.email);
      showToast(isNew ? `Account created — welcome ${account.name}!` : `Welcome back, ${account.name}!`);
    },
    [showToast]
  );

  const handleLogout = useCallback(() => {
    setCurrentUserEmail(null);
    showToast('Signed out');
  }, [showToast]);

  const handleCreateNote = useCallback((draft: { title: string; content: string }): Note => {
    const now = new Date().toISOString();
    const { category, tags } = autoCategorizeNote(draft.title, draft.content);
    const note: Note = {
      id: generateId(),
      title: draft.title,
      content: draft.content,
      category,
      tags,
      createdAt: now,
      updatedAt: now,
    };
    setNotes((prev) => [note, ...prev]);
    return note;
  }, []);

  const handleSaveVoiceToSmartNotes = useCallback(
    (title: string, content: string) => {
      handleCreateNote({ title, content });
      showToast('Saved to Smart Notes');
    },
    [handleCreateNote, showToast]
  );

  const handleUpdateNote = useCallback(
    (id: string, updates: { title: string; content: string; summary?: string[] }) => {
      const { category, tags } = autoCategorizeNote(updates.title, updates.content);
      const now = new Date().toISOString();
      setNotes((prev) =>
        prev.map((note) =>
          note.id === id
            ? {
                ...note,
                title: updates.title,
                content: updates.content,
                summary: updates.summary,
                category,
                tags,
                updatedAt: now,
              }
            : note
        )
      );
    },
    []
  );

  const handleDeleteNote = useCallback(
    (id: string) => {
      setNotes((prev) => prev.filter((n) => n.id !== id));
      showToast('Note deleted');
    },
    [showToast]
  );

  const handleAddTask = useCallback(
    (draft: { title: string; priority: TaskPriority; dueDate: string | null }) => {
      const task: Task = {
        id: generateId(),
        title: draft.title,
        priority: draft.priority,
        dueDate: draft.dueDate,
        completed: false,
        createdAt: new Date().toISOString(),
      };
      setTasks((prev) => [task, ...prev]);
      showToast('Task added');
    },
    [showToast]
  );

  const handleToggleTask = useCallback((id: string) => {
    setTasks((prev) =>
      prev.map((t) => (t.id === id ? { ...t, completed: !t.completed } : t))
    );
  }, []);

  const handleDeleteTask = useCallback(
    (id: string) => {
      setTasks((prev) => prev.filter((t) => t.id !== id));
      showToast('Task removed');
    },
    [showToast]
  );

  const handleInstallApp = useCallback(async () => {
    const outcome = await promptInstall();
    if (outcome === 'accepted') {
      showToast('OFF.Ai installed!');
    } else if (outcome === 'unavailable') {
      setActiveSection('settings');
      showToast('Open Settings for mobile/desktop install steps');
    }
  }, [promptInstall, showToast]);

  const speakReply = useCallback(
    (text: string) => {
      if (!settings.autoSpeak) return;
      void speakTextSmart(text, {
        lang: settings.voiceLang,
        ttsVoice: settings.ttsVoice,
        voiceMood: settings.voiceMood || 'natural',
        voiceName: settings.voiceName,
        rate: settings.voiceRate,
        useOnlineTts: settings.geminiOnlineEnabled && isBrowserOnline,
      });
    },
    [
      isBrowserOnline,
      settings.autoSpeak,
      settings.geminiOnlineEnabled,
      settings.ttsVoice,
      settings.voiceLang,
      settings.voiceMood,
      settings.voiceName,
      settings.voiceRate,
    ]
  );

  const handleSendMessage = useCallback(
    async (
      rawText: string,
      imageDataUrls?: string[],
      options?: { suppressAutoSpeak?: boolean }
    ): Promise<{ text: string; speechText?: string; source: 'local' | 'gemini' | 'error' } | null> => {
      const text = rawText.trim();
      const images = imageDataUrls?.filter(Boolean) ?? [];
      if (!text && images.length === 0) return null;

      const targetSessionId = activeSession?.id ?? activeSessionId;
      const shouldSpeak = !options?.suppressAutoSpeak;

      const userMessage: ChatMessage = {
        id: generateId(),
        role: 'user',
        text,
        createdAt: new Date().toISOString(),
        source: 'local',
        imageDataUrls: images.length > 0 ? images : undefined,
      };

      appendMessageToSession(targetSessionId, userMessage);

      // Detect on-demand Static CV / Resume request
      const isCvIntent =
        images.length === 0 &&
        /(?:\b(?:cv|resume|bio\s*data|biodata|curriculum\s*vitae)\b|سی\s*وی)/i.test(text) &&
        /(?:\b(?:make|build|create|generate|write|banao|bana|bna|likh|tayyar|format)\b|بنا|لکھ|تیار)/i.test(text);

      if (isCvIntent) {
        const emailMatch = text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
        const phoneMatch = text.match(/(?:\+92|03)\d{2}[-\s]?\d{7}/);
        const nameMatch = text.match(/(?:name|naam|نام)\s*(?:is|:|hai)?\s*([A-Za-z][A-Za-z\s]{2,35}?)(?:[,.\n]|phone|email|city|skill|edu|$)/i);
        const initialData: Partial<CvData> = {
          fullName: nameMatch?.[1]?.trim() ?? '',
          email: emailMatch?.[0] ?? '',
          phone: phoneMatch?.[0] ?? '',
          summary: text.length > 45 ? text : '',
        };
        const hasUrduScript = /[\u0600-\u06FF]/.test(text);
        const isRomanUrdu = /\b(meri|banao|bana|bna|kardo|karo|mujh|mein|likh)\b/i.test(text);
        const cvReply = hasUrduScript
          ? 'آپ کس فارمیٹ میں سی وی بنانا چاہتے ہیں؟ نیچے 4 اسٹائل دیے گئے ہیں، اپنی پسند کا اسٹائل منتخب کریں، تفصیلات چیک کریں اور PDF یا Word (.docx) میں ڈاؤن لوڈ کر لیں۔'
          : isRomanUrdu
            ? 'Aap kis format mein CV banana chahte hain? Neeche 4 static styles diye gaye hain — apna pasandeeda format chunein, details check karein, aur PDF ya Word (.docx) mein download kar lein.'
            : 'Which CV format would you like? Choose one of the 4 static styles below, review or fill in your details, and download it as PDF or Word (.docx).';
        appendMessageToSession(targetSessionId, {
          id: generateId(),
          role: 'assistant',
          text: cvReply,
          createdAt: new Date().toISOString(),
          source: 'local',
          cvRequest: { initialData },
        });
        if (shouldSpeak) speakReply(cvReply);
        return { text: cvReply, source: 'local' };
      }

      // Detect on-demand Word (.docx) or PDF (.pdf) generation request
      const wantsDocx =
        images.length === 0 &&
        /(?:\b(?:docx|word\s*file|ms\s*word|word\s*document|word\s*mein|word\s*main|in\s*word)\b|ورڈ\s*فائل|ڈاکس\s*فائل|ڈاکس)/i.test(text);
      const wantsPdf =
        images.length === 0 &&
        !wantsDocx &&
        /(?:\b(?:pdf\s*file|make\s*(?:a\s*)?pdf|create\s*(?:a\s*)?pdf|generate\s*(?:a\s*)?pdf|export\s*(?:as\s*)?pdf|pdf\s*banao|pdf\s*mein|pdf\s*main|in\s*pdf)\b|پی\s*ڈی\s*ایف)/i.test(text);
      const requestedDocType: 'docx' | 'pdf' | null = wantsDocx ? 'docx' : wantsPdf ? 'pdf' : null;
      const derivedDocTitle = requestedDocType
        ? text
            .replace(/\b(make|create|generate|write|me|a|an|the|in|into|as|file|document|docx|word|pdf|mein|main|banao|bana|do|likh|ke|for|about|please)\b/gi, ' ')
            .replace(/ورڈ|فائل|ڈاکس|پی|ڈی|ایف|بناؤ|بنا|لکھ|دو|میں/g, ' ')
            .replace(/\s+/g, ' ')
            .trim()
            .slice(0, 48) || 'OFF.Ai Document'
        : '';

      if (images.length === 0 && !requestedDocType) {
        const localResult = handleLocalCommand(
          text,
          { notes, tasks },
          settings.geminiOnlineEnabled
        );

        if (localResult.youtubeSearchQuery) {
          const query = localResult.youtubeSearchQuery;
          const fallbackUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;

          if (!isBrowserOnline) {
            const offlineMsg =
              localResult.reply ??
              `You're currently offline, so I can't fetch live YouTube videos for "${query}". Connect to the internet to watch them inside OFF.Ai.`;
            appendMessageToSession(targetSessionId, {
              id: generateId(),
              role: 'assistant',
              text: offlineMsg,
              createdAt: new Date().toISOString(),
              source: 'local',
              externalUrl: fallbackUrl,
              externalLabel: 'Open on YouTube when online',
            });
            if (shouldSpeak) speakReply(offlineMsg);
            return { text: offlineMsg, source: 'local' };
          }

          setIsThinking(true);
          try {
            const ytRes = await fetch('/api/youtube-search', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ query }),
            });
            const ytData = (await ytRes.json().catch(() => ({}))) as {
              videos?: YouTubeVideo[];
              error?: string;
            };
            if (!ytRes.ok || !Array.isArray(ytData.videos) || ytData.videos.length === 0) {
              throw new Error(ytData.error || 'No videos returned.');
            }
            const replyText = `Here are YouTube results for **${query}**. Tap **Watch** on any video to play it right here inside OFF.Ai.`;
            appendMessageToSession(targetSessionId, {
              id: generateId(),
              role: 'assistant',
              text: replyText,
              createdAt: new Date().toISOString(),
              source: 'gemini',
              youtubeQuery: query,
              youtubeVideos: ytData.videos,
              externalUrl: fallbackUrl,
              externalLabel: 'More on YouTube',
            });
            if (shouldSpeak) speakReply(`Here are YouTube results for ${query}.`);
            return { text: replyText, source: 'gemini' };
          } catch {
            const errText = `Couldn't load embedded YouTube results for **${query}** right now. Use the button below to view them directly on YouTube.`;
            appendMessageToSession(targetSessionId, {
              id: generateId(),
              role: 'assistant',
              text: errText,
              createdAt: new Date().toISOString(),
              source: 'error',
              externalUrl: fallbackUrl,
              externalLabel: 'Search on YouTube',
            });
            return { text: errText, source: 'error' };
          } finally {
            setIsThinking(false);
          }
        }

        if (localResult.handled) {
          if (localResult.newTask) {
            setTasks((prev) => [localResult.newTask!, ...prev]);
            showToast('Task saved offline');
          }
          if (localResult.newNote) {
            setNotes((prev) => [localResult.newNote!, ...prev]);
            showToast('Note saved offline');
          }
          if (localResult.completedTaskId) {
            setTasks((prev) =>
              prev.map((t) =>
                t.id === localResult.completedTaskId ? { ...t, completed: true } : t
              )
            );
            showToast('Task marked completed');
          }

          const replyText = localResult.reply ?? 'Done.';
          appendMessageToSession(targetSessionId, {
            id: generateId(),
            role: 'assistant',
            text: replyText,
            createdAt: new Date().toISOString(),
            source: 'local',
            actionLabel: localResult.actionLabel,
            actionTarget: localResult.actionTarget,
            externalUrl: localResult.externalUrl,
            externalLabel: localResult.externalLabel,
          });
          if (shouldSpeak) speakReply(replyText);
          return { text: replyText, source: 'local' };
        }
      } else if (!settings.geminiOnlineEnabled) {
        const replyText =
          images.length > 1
            ? `${images.length} photos attached! Turn on **Gemini Online** so OFF.Ai can analyze all of them together.`
            : 'Photo attached! Turn on **Gemini Online** to analyze it, or open **4K Enhancer** to upscale it offline.';
        appendMessageToSession(targetSessionId, {
          id: generateId(),
          role: 'assistant',
          text: replyText,
          createdAt: new Date().toISOString(),
          source: 'local',
          actionLabel: 'Open 4K Enhancer',
          actionTarget: 'enhancer',
        });
        return { text: replyText, source: 'local' };
      }

      if (!isBrowserOnline) {
        const offlineText =
          images.length > 0
            ? 'You are currently offline. Connect to the internet to analyze these photos with Gemini Online, or use the offline **4K Enhancer**.'
            : 'I am currently offline. Please connect to the internet and turn on **Gemini Online** for detailed answers, coding, and full translations.';
        appendMessageToSession(targetSessionId, {
          id: generateId(),
          role: 'assistant',
          text: offlineText,
          createdAt: new Date().toISOString(),
          source: 'local',
        });
        return { text: offlineText, source: 'local' };
      }

      setIsThinking(true);
      try {
        const recentHistory = messages
          .filter((m) => m.source !== 'error' && m.text.trim().length > 0)
          .slice(-10)
          .map((m) => ({ role: m.role, text: m.text }));

        const promptForApi = requestedDocType
          ? `${text}\n\n[FORMAT INSTRUCTION: Write the complete, detailed, well-structured content ready for a ${requestedDocType.toUpperCase()} document with clear headings and bullet points. Do NOT add conversational intro or outro filler.]`
          : text;

        const response = await fetch('/api/assistant', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt: promptForApi,
            history: recentHistory,
            images: images.length > 0 ? images.map((dataUrl) => ({ dataUrl })) : undefined,
            context: settings.includeWorkspaceContext
              ? buildWorkspaceContext(notes, tasks)
              : undefined,
          }),
        });

        const data = (await response.json().catch(() => ({}))) as {
          text?: string;
          speechText?: string;
          error?: string;
        };

        if (!response.ok || !data.text) {
          throw new Error(data.error || `Gemini request failed (${response.status}).`);
        }

        const docExportPayload: ChatDocExport | undefined = requestedDocType
          ? {
              type: requestedDocType,
              title: derivedDocTitle,
              content: data.text!,
            }
          : undefined;

        appendMessageToSession(targetSessionId, {
          id: generateId(),
          role: 'assistant',
          text: data.text!,
          speechText: data.speechText,
          createdAt: new Date().toISOString(),
          source: 'gemini',
          docExport: docExportPayload,
        });

        if (docExportPayload) {
          if (docExportPayload.type === 'docx') {
            void exportAsDocx(docExportPayload.title, docExportPayload.content);
            showToast('Word (.docx) file created & downloading');
          } else {
            exportAsPdf(docExportPayload.title, docExportPayload.content);
            showToast('PDF file created & downloading');
          }
        }

        if (shouldSpeak) {
          speakReply(
            requestedDocType
              ? `Your ${requestedDocType === 'docx' ? 'Word' : 'PDF'} file is ready and downloading.`
              : data.speechText || data.text!
          );
        }
        return { text: data.text!, speechText: data.speechText, source: 'gemini' };
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Unable to reach Gemini right now. Please try again.';
        appendMessageToSession(targetSessionId, {
          id: generateId(),
          role: 'assistant',
          text: message,
          createdAt: new Date().toISOString(),
          source: 'error',
        });
        return { text: message, source: 'error' };
      } finally {
        setIsThinking(false);
      }
    },
    [
      activeSession?.id,
      activeSessionId,
      appendMessageToSession,
      isBrowserOnline,
      messages,
      notes,
      settings.geminiOnlineEnabled,
      settings.includeWorkspaceContext,
      showToast,
      speakReply,
      tasks,
    ]
  );

  const handleExportJson = useCallback(() => {
    exportWorkspaceJson({
      sessions,
      activeSessionId,
      voiceNotes,
      notes,
      tasks,
      smsMessages,
      accounts,
      currentUserEmail,
      settings,
    });
    showToast('JSON backup downloaded');
  }, [
    accounts,
    activeSessionId,
    currentUserEmail,
    notes,
    sessions,
    settings,
    showToast,
    smsMessages,
    tasks,
    voiceNotes,
  ]);

  const handleClearAllData = useCallback(() => {
    const empty = clearWorkspaceData(true, accounts, currentUserEmail);
    setSessions(empty.sessions);
    setActiveSessionId(empty.activeSessionId);
    setVoiceNotes(empty.voiceNotes);
    setNotes(empty.notes);
    setTasks(empty.tasks);
    setSmsMessages(empty.smsMessages);
    setSettings(empty.settings);
    showToast('All local data cleared (account kept)');
  }, [accounts, currentUserEmail, showToast]);

  const mobileFrameActive = Boolean(settings.mobileFrame);

  return (
    <div
      className={`h-dvh w-full overflow-hidden ${
        mobileFrameActive
          ? 'mobile-frame-backdrop flex items-center justify-center md:p-4'
          : 'bg-[#060b16]'
      } ${settings.reducedMotion ? 'reduced-motion' : ''}`}
    >
      <div
        className={`relative flex h-full w-full overflow-hidden bg-[#060b16] text-slate-100 ${
          mobileFrameActive
            ? 'mobile-frame-shell max-w-[430px] md:h-[min(890px,95dvh)] md:rounded-[34px] md:ring-1 md:ring-white/15 md:shadow-[0_30px_90px_-15px_rgba(0,0,0,0.65)]'
            : ''
        }`}
      >
        <Sidebar
          activeSection={activeSection}
          onSelectSection={setActiveSection}
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
          sessions={sessions}
          activeSessionId={activeSessionId}
          onSelectSession={handleSelectSession}
          onNewChat={handleNewChat}
          onDeleteSession={handleDeleteSession}
          voiceNotesCount={voiceNotes.length}
          notesCount={notes.length}
          pendingTasksCount={pendingTasksCount}
          currentAccount={currentAccount}
          onOpenAccount={() => setAccountModalOpen(true)}
          geminiOnlineEnabled={settings.geminiOnlineEnabled}
          onToggleGeminiOnline={handleToggleGeminiOnline}
          isBrowserOnline={isBrowserOnline}
          canInstall={canInstall}
          onInstallApp={handleInstallApp}
          theme={settings.theme || 'dark'}
          onChangeTheme={(theme) => handleUpdateSettings({ theme })}
          fontFamily={settings.fontFamily || 'jakarta'}
          onChangeFont={(fontFamily) => handleUpdateSettings({ fontFamily })}
          mobileFrame={mobileFrameActive}
          onToggleMobileFrame={() =>
            handleUpdateSettings({ mobileFrame: !mobileFrameActive })
          }
          forceMobileDrawer={mobileFrameActive}
        />

        <main className="relative flex min-w-0 flex-1 flex-col overflow-hidden">
          {activeSection === 'chat' && (
            <ChatView
              messages={messages}
              chatTitle={activeSession?.title}
              isThinking={isThinking}
              geminiOnlineEnabled={settings.geminiOnlineEnabled}
              onToggleGeminiOnline={handleToggleGeminiOnline}
              voiceLang={settings.voiceLang}
              onChangeVoiceLang={(lang) => handleUpdateSettings({ voiceLang: lang })}
              autoSpeak={settings.autoSpeak}
              ttsVoice={settings.ttsVoice}
              voiceMood={settings.voiceMood || 'natural'}
              voiceName={settings.voiceName}
              voiceRate={settings.voiceRate}
              onToggleAutoSpeak={handleToggleAutoSpeak}
              isBrowserOnline={isBrowserOnline}
              onSendMessage={handleSendMessage}
              onNewChat={handleNewChat}
              onClearChat={handleClearChat}
              onNavigate={setActiveSection}
              onOpenMobileMenu={() => setMobileMenuOpen(true)}
              mobileFrame={mobileFrameActive}
            />
          )}

        {activeSection === 'features' && (
          <FeaturesView
            onNavigate={setActiveSection}
            onOpenMobileMenu={() => setMobileMenuOpen(true)}
          />
        )}

        {activeSection === 'voice-notes' && (
          <VoiceNotesView
            voiceNotes={voiceNotes}
            geminiOnlineEnabled={settings.geminiOnlineEnabled}
            isBrowserOnline={isBrowserOnline}
            ttsVoice={settings.ttsVoice}
            voiceMood={settings.voiceMood || 'natural'}
            voiceRate={settings.voiceRate}
            onSaveVoiceNote={handleSaveVoiceNote}
            onDeleteVoiceNote={handleDeleteVoiceNote}
            onSaveToSmartNotes={handleSaveVoiceToSmartNotes}
            onOpenMobileMenu={() => setMobileMenuOpen(true)}
          />
        )}

        {activeSection === 'notes' && (
          <NotesView
            notes={notes}
            onCreateNote={handleCreateNote}
            onUpdateNote={handleUpdateNote}
            onDeleteNote={handleDeleteNote}
            onOpenMobileMenu={() => setMobileMenuOpen(true)}
          />
        )}

        {activeSection === 'tasks' && (
          <TasksView
            tasks={tasks}
            onAddTask={handleAddTask}
            onToggleTask={handleToggleTask}
            onDeleteTask={handleDeleteTask}
            onOpenMobileMenu={() => setMobileMenuOpen(true)}
          />
        )}

        {activeSection === 'enhancer' && (
          <EnhancerView onOpenMobileMenu={() => setMobileMenuOpen(true)} />
        )}

        {activeSection === 'payment-check' && (
          <PaymentCheckView
            geminiOnlineEnabled={settings.geminiOnlineEnabled}
            isBrowserOnline={isBrowserOnline}
            onOpenMobileMenu={() => setMobileMenuOpen(true)}
            onEnableOnline={() => handleUpdateSettings({ geminiOnlineEnabled: true })}
          />
        )}

        {activeSection === 'settings' && (
          <SettingsView
            settings={settings}
            onUpdateSettings={handleUpdateSettings}
            counts={{
              sessions: sessions.length,
              messages: totalMessagesCount,
              voiceNotes: voiceNotes.length,
              notes: notes.length,
              tasks: tasks.length,
            }}
            currentAccountEmail={currentAccount?.email ?? null}
            onOpenAccount={() => setAccountModalOpen(true)}
            onExportJson={handleExportJson}
            onClearAllData={handleClearAllData}
            onOpenMobileMenu={() => setMobileMenuOpen(true)}
            canInstall={canInstall}
            isInstalled={isInstalled}
            isIos={isIos}
            onInstallApp={handleInstallApp}
          />
        )}

        <AccountModal
          open={accountModalOpen}
          onClose={() => setAccountModalOpen(false)}
          accounts={accounts}
          currentAccount={currentAccount}
          onAuthSuccess={handleAuthSuccess}
          onLogout={handleLogout}
        />

        {toast && (
          <div
            role="status"
            aria-live="polite"
            className={`animate-fade-up pointer-events-none ${
              mobileFrameActive ? 'absolute bottom-20 left-1/2 -translate-x-1/2' : 'fixed bottom-6 right-6'
            } z-40 rounded-xl bg-[#0c1a30]/95 px-3.5 py-2 text-xs font-medium text-sky-200 ring-1 ring-sky-400/35 shadow-xl backdrop-blur-md whitespace-nowrap`}
          >
            {toast}
          </div>
        )}
        </main>
      </div>
    </div>
  );
}

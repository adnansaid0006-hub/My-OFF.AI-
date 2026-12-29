import {
  AssistantSettings,
  ChatMessage,
  ChatSession,
  LocalAccount,
  Note,
  SmsMessage,
  Task,
  VoiceNote,
  WorkspaceExport,
  WorkspaceSnapshot,
} from '../types/assistant';

const STORAGE_KEYS = {
  initialized: 'luma.v1.initialized',
  messages: 'luma.v1.messages',
  sessions: 'offai.v2.sessions',
  activeSessionId: 'offai.v2.activeSessionId',
  voiceNotes: 'ofai.v1.voiceNotes',
  notes: 'luma.v1.notes',
  tasks: 'luma.v1.tasks',
  smsMessages: 'offai.v2.smsMessages',
  accounts: 'offai.v2.accounts',
  currentUserEmail: 'offai.v2.currentUserEmail',
  settings: 'luma.v1.settings',
} as const;

export const DEFAULT_SETTINGS: AssistantSettings = {
  geminiOnlineEnabled: true,
  voiceLang: 'ur-PK',
  autoSpeak: true,
  ttsVoice: 'Aoede',
  voiceMood: 'natural',
  voiceName: '',
  voiceRate: 1.0,
  includeWorkspaceContext: true,
  reducedMotion: false,
  voiceProfileVersion: 5,
  theme: 'dark',
  fontFamily: 'jakarta',
  mobileFrame: false,
};

export function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function deriveChatTitle(messages: ChatMessage[]): string {
  const firstUser = messages.find((m) => m.role === 'user' && m.text.trim().length > 0);
  if (firstUser) {
    const clean = firstUser.text.trim().replace(/\s+/g, ' ');
    return clean.length > 36 ? `${clean.slice(0, 33)}...` : clean;
  }
  const hasPhoto = messages.some((m) => (m.imageDataUrls?.length ?? 0) > 0 || Boolean(m.imageDataUrl));
  if (hasPhoto) return 'Photo Analysis Chat';
  return 'New Chat';
}

export function createEmptySession(): ChatSession {
  const now = new Date().toISOString();
  return {
    id: generateId(),
    title: 'New Chat',
    messages: [],
    createdAt: now,
    updatedAt: now,
  };
}

function formatOffsetDate(daysFromToday: number): string {
  const date = new Date();
  date.setDate(date.getDate() + daysFromToday);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function createStarterNotes(): Note[] {
  const now = new Date().toISOString();
  return [
    {
      id: generateId(),
      title: 'OFF.Ai Project Submission Guide',
      content:
        'OFF.Ai is a multilingual AI Digital Assistant developed by Adnan Saeed. It supports strict Roman Urdu, Pashto, and English chat, offline voice notes with PDF and DOCX export, live YouTube video search inside chat, multi-image analysis up to 20 photos, JazzCash/EasyPaisa fake screenshot detector, face-preserving 4K image enhancer, smart auto-tagged notes, tasks, and Hi Mister wake word voice mode.',
      category: 'Work',
      tags: ['work', 'project', 'presentation'],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: generateId(),
      title: 'Operating Systems Exam Review',
      content:
        'Focus revision on virtual memory paging, page replacement algorithms (LRU vs Clock), and CPU scheduling fairness. Complete practice problems for deadlock prevention using Banker algorithm. Remember to review semaphore synchronization examples from lecture seven.',
      category: 'Study',
      tags: ['study', 'exam', 'review'],
      createdAt: now,
      updatedAt: now,
    },
  ];
}

function createStarterTasks(): Task[] {
  const now = new Date().toISOString();
  return [
    {
      id: generateId(),
      title: 'Test voice note PDF & DOCX export demo',
      priority: 'High',
      dueDate: formatOffsetDate(0),
      completed: false,
      createdAt: now,
    },
    {
      id: generateId(),
      title: 'Prepare project submission presentation',
      priority: 'Medium',
      dueDate: formatOffsetDate(1),
      completed: false,
      createdAt: now,
    },
  ];
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function loadWorkspace(): WorkspaceSnapshot {
  try {
    const initialized = localStorage.getItem(STORAGE_KEYS.initialized) === 'true';
    if (!initialized) {
      const initialSession = createEmptySession();
      const snapshot: WorkspaceSnapshot = {
        sessions: [initialSession],
        activeSessionId: initialSession.id,
        voiceNotes: [],
        notes: createStarterNotes(),
        tasks: createStarterTasks(),
        smsMessages: [],
        accounts: [],
        currentUserEmail: null,
        settings: DEFAULT_SETTINGS,
      };
      saveWorkspace(snapshot);
      return snapshot;
    }

    const storedSettings = readJson<Partial<AssistantSettings>>(STORAGE_KEYS.settings, {});
    let sessions = readJson<ChatSession[]>(STORAGE_KEYS.sessions, []);

    // Seamlessly migrate legacy single-chat history into first session
    if (sessions.length === 0) {
      const legacyMessages = readJson<ChatMessage[]>(STORAGE_KEYS.messages, []);
      const migrated = createEmptySession();
      if (legacyMessages.length > 0) {
        migrated.messages = legacyMessages;
        migrated.title = deriveChatTitle(legacyMessages);
        migrated.updatedAt = legacyMessages[legacyMessages.length - 1]?.createdAt ?? migrated.updatedAt;
      }
      sessions = [migrated];
    }

    const storedActiveId = localStorage.getItem(STORAGE_KEYS.activeSessionId) ?? '';
    const activeSessionId = sessions.some((s) => s.id === storedActiveId)
      ? storedActiveId
      : sessions[0].id;

    const needsFemaleVoiceDefault = (storedSettings.voiceProfileVersion ?? 1) < 5;
    const rawSavedLang = storedSettings.voiceLang ?? DEFAULT_SETTINGS.voiceLang;
    const safeSavedLang = rawSavedLang.toLowerCase().startsWith('hi') ? 'ur-PK' : rawSavedLang;
    const mergedSettings: AssistantSettings = needsFemaleVoiceDefault
      ? {
          ...DEFAULT_SETTINGS,
          ...storedSettings,
          voiceLang: safeSavedLang,
          ttsVoice: 'Aoede',
          voiceMood: storedSettings.voiceMood ?? 'natural',
          voiceRate: 1.0,
          mobileFrame: (storedSettings.voiceProfileVersion ?? 1) < 4 ? false : Boolean(storedSettings.mobileFrame),
          voiceProfileVersion: 5,
        }
      : {
          ...DEFAULT_SETTINGS,
          ...storedSettings,
          voiceLang: safeSavedLang,
        };

    return {
      sessions,
      activeSessionId,
      voiceNotes: readJson<VoiceNote[]>(STORAGE_KEYS.voiceNotes, []),
      notes: readJson<Note[]>(STORAGE_KEYS.notes, []),
      tasks: readJson<Task[]>(STORAGE_KEYS.tasks, []),
      smsMessages: readJson<SmsMessage[]>(STORAGE_KEYS.smsMessages, []),
      accounts: readJson<LocalAccount[]>(STORAGE_KEYS.accounts, []),
      currentUserEmail: localStorage.getItem(STORAGE_KEYS.currentUserEmail) || null,
      settings: mergedSettings,
    };
  } catch {
    const emptySession = createEmptySession();
    return {
      sessions: [emptySession],
      activeSessionId: emptySession.id,
      voiceNotes: [],
      notes: [],
      tasks: [],
      smsMessages: [],
      accounts: [],
      currentUserEmail: null,
      settings: DEFAULT_SETTINGS,
    };
  }
}

export function saveSessions(sessions: ChatSession[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.initialized, 'true');
    localStorage.setItem(STORAGE_KEYS.sessions, JSON.stringify(sessions));
  } catch {
    // Trim heavy base64 images if localStorage quota is full while preserving all text history.
    try {
      const trimmed = sessions.map((s) => ({
        ...s,
        messages: s.messages.map((m) => ({
          ...m,
          imageDataUrl: undefined,
          imageDataUrls: m.imageDataUrls ? m.imageDataUrls.slice(0, 1) : undefined,
        })),
      }));
      localStorage.setItem(STORAGE_KEYS.sessions, JSON.stringify(trimmed));
    } catch {
      try {
        const textOnly = sessions.map((s) => ({
          ...s,
          messages: s.messages.map((m) => ({
            ...m,
            imageDataUrl: undefined,
            imageDataUrls: undefined,
          })),
        }));
        localStorage.setItem(STORAGE_KEYS.sessions, JSON.stringify(textOnly));
      } catch {
        // Ignore completely full storage.
      }
    }
  }
}

export function saveActiveSessionId(id: string): void {
  try {
    localStorage.setItem(STORAGE_KEYS.activeSessionId, id);
  } catch {
    // Ignore storage error.
  }
}

export function saveVoiceNotes(voiceNotes: VoiceNote[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.initialized, 'true');
    localStorage.setItem(STORAGE_KEYS.voiceNotes, JSON.stringify(voiceNotes));
  } catch {
    // Ignore quota errors safely.
  }
}

export function saveNotes(notes: Note[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.initialized, 'true');
    localStorage.setItem(STORAGE_KEYS.notes, JSON.stringify(notes));
  } catch {
    // Ignore quota errors safely.
  }
}

export function saveTasks(tasks: Task[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.initialized, 'true');
    localStorage.setItem(STORAGE_KEYS.tasks, JSON.stringify(tasks));
  } catch {
    // Ignore quota errors safely.
  }
}

export function saveSmsMessages(smsMessages: SmsMessage[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.initialized, 'true');
    localStorage.setItem(STORAGE_KEYS.smsMessages, JSON.stringify(smsMessages));
  } catch {
    // Ignore quota errors safely.
  }
}

export function saveAccounts(accounts: LocalAccount[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.accounts, JSON.stringify(accounts));
  } catch {
    // Ignore quota errors safely.
  }
}

export function saveCurrentUserEmail(email: string | null): void {
  try {
    if (email) {
      localStorage.setItem(STORAGE_KEYS.currentUserEmail, email);
    } else {
      localStorage.removeItem(STORAGE_KEYS.currentUserEmail);
    }
  } catch {
    // Ignore storage error.
  }
}

export function saveSettings(settings: AssistantSettings): void {
  try {
    localStorage.setItem(STORAGE_KEYS.initialized, 'true');
    localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
  } catch {
    // Ignore quota errors safely.
  }
}

export function saveWorkspace(snapshot: WorkspaceSnapshot): void {
  saveSessions(snapshot.sessions);
  saveActiveSessionId(snapshot.activeSessionId);
  saveVoiceNotes(snapshot.voiceNotes);
  saveNotes(snapshot.notes);
  saveTasks(snapshot.tasks);
  saveSmsMessages(snapshot.smsMessages);
  saveAccounts(snapshot.accounts);
  saveCurrentUserEmail(snapshot.currentUserEmail);
  saveSettings(snapshot.settings);
}

export function clearWorkspaceData(keepAccounts = true, existingAccounts: LocalAccount[] = [], existingEmail: string | null = null): WorkspaceSnapshot {
  const fresh = createEmptySession();
  const empty: WorkspaceSnapshot = {
    sessions: [fresh],
    activeSessionId: fresh.id,
    voiceNotes: [],
    notes: [],
    tasks: [],
    smsMessages: [],
    accounts: keepAccounts ? existingAccounts : [],
    currentUserEmail: keepAccounts ? existingEmail : null,
    settings: DEFAULT_SETTINGS,
  };
  saveWorkspace(empty);
  return empty;
}

export function getStorageBytes(): number {
  let total = 0;
  for (const key of Object.values(STORAGE_KEYS)) {
    try {
      const value = localStorage.getItem(key);
      if (value) {
        total += (key.length + value.length) * 2;
      }
    } catch {
      // Ignore unavailable storage keys.
    }
  }
  return total;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function exportWorkspaceJson(snapshot: WorkspaceSnapshot): void {
  // Strip password hashes from exported backup
  const safeAccounts = snapshot.accounts.map((a) => ({
    ...a,
    passwordHash: '[redacted]',
  }));
  const payload: WorkspaceExport = {
    app: 'OFF.Ai — AI Digital Assistant',
    version: 3,
    exportedAt: new Date().toISOString(),
    ...snapshot,
    accounts: safeAccounts,
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const dateStamp = new Date().toISOString().slice(0, 10);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `off-ai-backup-${dateStamp}.json`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

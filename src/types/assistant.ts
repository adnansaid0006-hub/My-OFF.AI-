export type NavSection =
  | 'chat'
  | 'features'
  | 'voice-notes'
  | 'notes'
  | 'tasks'
  | 'enhancer'
  | 'payment-check'
  | 'settings';

export type NoteCategory = 'Study' | 'Work' | 'Personal' | 'Health' | 'General';

export type TaskPriority = 'High' | 'Medium' | 'Low';

export type TaskFilter = 'All' | 'Pending' | 'Completed';

export type GeminiTtsVoice =
  | 'Aoede'
  | 'Kore'
  | 'Leda'
  | 'Zephyr'
  | 'Despina'
  | 'Puck'
  | 'Charon'
  | 'Orus'
  | 'Fenrir';

export type VoiceMood = 'natural' | 'calm' | 'fast' | 'serious' | 'funny' | 'robotic';

export type AppTheme =
  | 'dark'
  | 'light'
  | 'red'
  | 'pink'
  | 'emerald'
  | 'purple'
  | 'ocean'
  | 'gold'
  | 'sunset'
  | 'cyan'
  | 'indigo'
  | 'lime'
  | 'coffee'
  | 'graphite'
  | 'sakura'
  | 'mint'
  | 'lavender'
  | 'sand';

export interface YouTubeVideo {
  id: string;
  title: string;
  channel: string;
  duration: string;
  views: string;
  thumbnail: string;
  url: string;
}

export type CvTemplateId = 'modern-blue' | 'classic-formal' | 'minimal-clean' | 'creative-dark';

export interface CvData {
  fullName: string;
  jobTitle: string;
  phone: string;
  email: string;
  city: string;
  summary: string;
  education: string;
  experience: string;
  skills: string;
  languages: string;
}

export interface ChatDocExport {
  type: 'pdf' | 'docx';
  title: string;
  content: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  createdAt: string;
  source: 'local' | 'gemini' | 'error';
  imageDataUrl?: string;
  imageDataUrls?: string[];
  actionLabel?: string;
  actionTarget?: 'notes' | 'tasks' | 'camera' | 'voice-notes' | 'features' | 'enhancer' | 'payment-check';
  externalUrl?: string;
  externalLabel?: string;
  youtubeVideos?: YouTubeVideo[];
  youtubeQuery?: string;
  speechText?: string;
  docExport?: ChatDocExport;
  cvRequest?: {
    initialData?: Partial<CvData>;
  };
}

export interface ChatSession {
  id: string;
  title: string;
  messages: ChatMessage[];
  createdAt: string;
  updatedAt: string;
}

export interface VoiceNote {
  id: string;
  originalText: string;
  detectedLanguage: string;
  englishTranslation?: string;
  urduTranslation?: string;
  topicTitle?: string;
  topicBody?: string;
  createdAt: string;
}

export interface SmsMessage {
  id: string;
  recipient: string;
  body: string;
  createdAt: string;
}

export interface LocalAccount {
  email: string;
  name: string;
  salt: string;
  passwordHash: string;
  createdAt: string;
}

export interface Note {
  id: string;
  title: string;
  content: string;
  category: NoteCategory;
  tags: string[];
  summary?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface Task {
  id: string;
  title: string;
  priority: TaskPriority;
  dueDate: string | null;
  completed: boolean;
  createdAt: string;
}

export type AppFontId =
  | 'jakarta'
  | 'lucida-handwriting'
  | 'candara'
  | 'times-new-roman'
  | 'inter'
  | 'poppins'
  | 'roboto'
  | 'open-sans'
  | 'montserrat'
  | 'lato'
  | 'nunito'
  | 'raleway'
  | 'ubuntu'
  | 'quicksand'
  | 'georgia'
  | 'garamond'
  | 'palatino'
  | 'merriweather'
  | 'playfair'
  | 'lora'
  | 'dancing-script'
  | 'pacifico'
  | 'caveat'
  | 'great-vibes'
  | 'comic-sans'
  | 'jetbrains-mono'
  | 'courier-new'
  | 'noto-nastaliq';

export interface AssistantSettings {
  geminiOnlineEnabled: boolean;
  voiceLang: string;
  autoSpeak: boolean;
  ttsVoice: GeminiTtsVoice;
  voiceMood?: VoiceMood;
  voiceName: string;
  voiceRate: number;
  includeWorkspaceContext: boolean;
  reducedMotion: boolean;
  voiceProfileVersion?: number;
  theme?: AppTheme;
  fontFamily?: AppFontId;
  mobileFrame?: boolean;
}

export interface WorkspaceSnapshot {
  sessions: ChatSession[];
  activeSessionId: string;
  voiceNotes: VoiceNote[];
  notes: Note[];
  tasks: Task[];
  smsMessages: SmsMessage[];
  accounts: LocalAccount[];
  currentUserEmail: string | null;
  settings: AssistantSettings;
}

export interface WorkspaceExport extends WorkspaceSnapshot {
  exportedAt: string;
  app: string;
  version: number;
}

import { Note, NoteCategory, Task, TaskPriority } from '../types/assistant';
import { solveOfflineProblem } from './offlineSolver';
import { translateOffline } from './offlineTranslate';
import { generateId } from './storage';

const CATEGORY_KEYWORDS: Record<Exclude<NoteCategory, 'General'>, string[]> = {
  Study: [
    'study',
    'exam',
    'quiz',
    'lecture',
    'homework',
    'assignment',
    'chapter',
    'course',
    'university',
    'college',
    'school',
    'revision',
    'flashcard',
    'thesis',
    'research',
    'math',
    'physics',
    'algorithm',
    'book',
    'learn',
    'reading',
  ],
  Work: [
    'work',
    'meeting',
    'sprint',
    'roadmap',
    'project',
    'deadline',
    'client',
    'email',
    'report',
    'team',
    'manager',
    'salary',
    'budget',
    'launch',
    'design',
    'engineering',
    'feature',
    'review',
    'presentation',
    'slides',
    'interview',
    'invoice',
    'office',
    'deploy',
    'release',
  ],
  Health: [
    'health',
    'workout',
    'gym',
    'run',
    'walk',
    'water',
    'sleep',
    'doctor',
    'dentist',
    'medicine',
    'vitamin',
    'diet',
    'meal',
    'protein',
    'cardio',
    'yoga',
    'stretch',
    'mental',
    'meditation',
    'calories',
    'therapy',
    'appointment',
  ],
  Personal: [
    'family',
    'friend',
    'birthday',
    'grocery',
    'groceries',
    'shopping',
    'home',
    'rent',
    'trip',
    'travel',
    'flight',
    'hotel',
    'weekend',
    'dinner',
    'coffee',
    'gift',
    'car',
    'pet',
    'journal',
    'movie',
    'plan',
    'idea',
    'personal',
    'bills',
  ],
};

const STOP_WORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'been', 'but', 'by', 'can', 'could',
  'did', 'do', 'does', 'for', 'from', 'get', 'got', 'had', 'has', 'have', 'he',
  'her', 'here', 'hers', 'him', 'his', 'how', 'i', 'if', 'in', 'into', 'is',
  'it', 'its', 'just', 'like', 'may', 'me', 'more', 'most', 'my', 'new', 'no',
  'not', 'now', 'of', 'on', 'one', 'only', 'or', 'other', 'our', 'out', 'over',
  'really', 'she', 'should', 'so', 'some', 'such', 'than', 'that', 'the', 'their',
  'them', 'then', 'there', 'these', 'they', 'this', 'those', 'through', 'to',
  'too', 'up', 'use', 'very', 'was', 'we', 'were', 'what', 'when', 'where',
  'which', 'while', 'who', 'will', 'with', 'would', 'you', 'your', 'also',
]);

const ACTION_VERBS = new Set([
  'complete', 'finish', 'ship', 'send', 'prepare', 'review', 'focus', 'remember',
  'must', 'need', 'important', 'schedule', 'submit', 'confirm', 'update', 'build',
  'fix', 'buy', 'call', 'book', 'write', 'summarize', 'check', 'plan', 'key',
]);

export function autoCategorizeNote(
  title: string,
  content: string
): { category: NoteCategory; tags: string[] } {
  const combined = `${title} ${content}`.toLowerCase();
  const words = combined.match(/[a-z0-9]+/g) ?? [];
  const wordCounts = new Map<string, number>();

  for (const word of words) {
    wordCounts.set(word, (wordCounts.get(word) ?? 0) + 1);
  }

  let bestCategory: NoteCategory = 'General';
  let bestScore = 0;
  const matchedTags: string[] = [];

  for (const [category, keywords] of Object.entries(CATEGORY_KEYWORDS) as Array<
    [Exclude<NoteCategory, 'General'>, string[]]
  >) {
    let score = 0;
    const categoryMatches: string[] = [];
    for (const kw of keywords) {
      const count = wordCounts.get(kw) ?? 0;
      if (count > 0) {
        score += count + (title.toLowerCase().includes(kw) ? 1.5 : 0);
        categoryMatches.push(kw);
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestCategory = category;
      matchedTags.length = 0;
      matchedTags.push(...categoryMatches.slice(0, 3));
    }
  }

  const tags = new Set<string>();
  if (bestCategory !== 'General') {
    tags.add(bestCategory.toLowerCase());
  }
  for (const tag of matchedTags) {
    tags.add(tag);
  }

  // Fill up to 3 tags with top meaningful non-stop words if needed.
  if (tags.size < 3) {
    const frequent = Array.from(wordCounts.entries())
      .filter(([w]) => w.length >= 4 && !STOP_WORDS.has(w) && !tags.has(w))
      .sort((a, b) => b[1] - a[1]);
    for (const [word] of frequent) {
      if (tags.size >= 3) break;
      tags.add(word);
    }
  }

  return { category: bestCategory, tags: Array.from(tags) };
}

export function summarizeNoteLocally(content: string, maxBullets = 4): string[] {
  const cleaned = content.replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];

  // Split by line breaks or sentence terminators while keeping readable clauses.
  const rawSentences = content
    .split(/(?:\r?\n)+|(?<=[.!?])\s+/)
    .map((s) => s.replace(/^[-*•\d.)\s]+/, '').trim())
    .filter((s) => s.length >= 16);

  if (rawSentences.length === 0) {
    return [cleaned.length > 160 ? `${cleaned.slice(0, 157)}...` : cleaned];
  }

  if (rawSentences.length <= 2) {
    return rawSentences.slice(0, maxBullets);
  }

  const frequencies = new Map<string, number>();
  const allWords = cleaned.toLowerCase().match(/[a-z0-9]+/g) ?? [];
  for (const w of allWords) {
    if (w.length < 3 || STOP_WORDS.has(w)) continue;
    frequencies.set(w, (frequencies.get(w) ?? 0) + 1);
  }

  const scored = rawSentences.map((sentence, index) => {
    const words = sentence.toLowerCase().match(/[a-z0-9]+/g) ?? [];
    let keywordScore = 0;
    let actionBonus = 0;
    const seenInSentence = new Set<string>();

    for (const w of words) {
      if (STOP_WORDS.has(w)) continue;
      if (!seenInSentence.has(w)) {
        seenInSentence.add(w);
        keywordScore += frequencies.get(w) ?? 0;
      }
      if (ACTION_VERBS.has(w)) {
        actionBonus += 2;
      }
    }

    const density = words.length > 0 ? keywordScore / Math.sqrt(words.length) : 0;
    const positionBonus = index === 0 ? 1.6 : index === rawSentences.length - 1 ? 0.6 : 0;
    const numberBonus = /\b\d+(?::\d+)?\b/.test(sentence) ? 1.2 : 0;
    const lengthPenalty = words.length > 42 ? 1.2 : 0;

    return {
      sentence,
      index,
      score: density + actionBonus + positionBonus + numberBonus - lengthPenalty,
    };
  });

  const targetCount = Math.min(maxBullets, Math.max(2, Math.ceil(rawSentences.length * 0.6)));
  const selected = scored
    .sort((a, b) => b.score - a.score)
    .slice(0, targetCount)
    .sort((a, b) => a.index - b.index)
    .map((item) => item.sentence);

  return selected;
}

export function buildWorkspaceContext(notes: Note[], tasks: Task[]): string {
  const pending = tasks.filter((t) => !t.completed).slice(0, 12);
  const completedCount = tasks.length - tasks.filter((t) => !t.completed).length;

  const taskLines =
    pending.length > 0
      ? pending
          .map(
            (t) =>
              `- [${t.priority}] ${t.title}${t.dueDate ? ` (due ${t.dueDate})` : ''}`
          )
          .join('\n')
      : '- No pending tasks';

  const noteLines =
    notes.length > 0
      ? notes
          .slice(0, 8)
          .map(
            (n) =>
              `- [${n.category}] ${n.title}: ${n.content.replace(/\s+/g, ' ').slice(0, 160)}`
          )
          .join('\n')
      : '- No saved notes';

  return `Pending tasks (${pending.length} pending, ${completedCount} completed):\n${taskLines}\n\nRecent notes (${notes.length} total):\n${noteLines}`;
}

function getDateIso(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function parseTaskDetails(rawText: string): {
  title: string;
  priority: TaskPriority;
  dueDate: string | null;
} {
  let title = rawText.trim();
  let priority: TaskPriority = 'Medium';
  let dueDate: string | null = null;

  // Priority extraction
  if (/\b(high priority|urgent|asap|important)\b/i.test(title) || /\[high\]/i.test(title)) {
    priority = 'High';
    title = title.replace(/\b(high priority|urgent|asap|important)\b|\[high\]/gi, '');
  } else if (/\b(low priority|someday|whenever)\b/i.test(title) || /\[low\]/i.test(title)) {
    priority = 'Low';
    title = title.replace(/\b(low priority|someday|whenever)\b|\[low\]/gi, '');
  } else if (/\b(medium priority|normal priority)\b/i.test(title) || /\[medium\]/i.test(title)) {
    priority = 'Medium';
    title = title.replace(/\b(medium priority|normal priority)\b|\[medium\]/gi, '');
  }

  // Due date extraction (YYYY-MM-DD, today, tomorrow)
  const isoMatch = title.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  if (isoMatch) {
    dueDate = isoMatch[1];
    title = title.replace(new RegExp(`(?:by|on|due)?\\s*${isoMatch[1]}`, 'i'), '');
  } else if (/\btomorrow\b/i.test(title)) {
    dueDate = getDateIso(1);
    title = title.replace(/\b(?:by|on|due)?\s*tomorrow\b/gi, '');
  } else if (/\btoday\b/i.test(title)) {
    dueDate = getDateIso(0);
    title = title.replace(/\b(?:by|on|due)?\s*today\b/gi, '');
  }

  title = title
    .replace(/\s*[,|-]\s*$/g, '')
    .replace(/\(\s*\)/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

  if (!title) {
    title = rawText.trim();
  }

  return { title, priority, dueDate };
}

function generateNoteTitle(text: string): string {
  const firstLine = text.split(/\r?\n/)[0]?.trim() ?? text.trim();
  const words = firstLine.split(/\s+/).slice(0, 6).join(' ');
  const trimmed = words.replace(/[.,;:!?]+$/, '');
  return trimmed.length > 0 ? trimmed.charAt(0).toUpperCase() + trimmed.slice(1) : 'Quick Note';
}

export interface LocalCommandResult {
  handled: boolean;
  reply?: string;
  actionLabel?: string;
  actionTarget?: 'notes' | 'tasks' | 'camera' | 'voice-notes' | 'features' | 'enhancer' | 'payment-check';
  externalUrl?: string;
  externalLabel?: string;
  youtubeSearchQuery?: string;
  newTask?: Task;
  newNote?: Note;
  completedTaskId?: string;
}

function pickRandom(items: string[]): string {
  return items[Math.floor(Math.random() * items.length)];
}

export function handleLocalCommand(
  rawInput: string,
  workspace: { notes: Note[]; tasks: Task[] },
  geminiOnlineEnabled: boolean
): LocalCommandResult {
  const input = rawInput.trim();
  if (!input) return { handled: true, reply: 'Type a command or prompt to get started.' };

  // 1. Add task command
  const addTaskMatch = input.match(
    /^(?:add\s+(?:a\s+)?task|new\s+task|create\s+(?:a\s+)?task|todo|remind\s+me\s+to)\s*[:\-]?\s+(.+)$/i
  );
  if (addTaskMatch) {
    const rawBody = addTaskMatch[1].trim();
    const { title, priority, dueDate } = parseTaskDetails(rawBody);
    const task: Task = {
      id: generateId(),
      title,
      priority,
      dueDate,
      completed: false,
      createdAt: new Date().toISOString(),
    };
    const meta = [
      `Priority: ${priority}`,
      dueDate ? `Due: ${dueDate}` : 'No due date',
    ].join(' · ');

    return {
      handled: true,
      newTask: task,
      reply: `Added task "${task.title}".\n${meta}`,
      actionLabel: 'Open Tasks',
      actionTarget: 'tasks',
    };
  }

  // 2. Save note command
  const saveNoteMatch = input.match(
    /^(?:save\s+(?:a\s+)?note|take\s+(?:a\s+)?note|add\s+(?:a\s+)?note|new\s+note|note)\s*[:\-]\s*(.+)$/is
  );
  if (saveNoteMatch) {
    const content = saveNoteMatch[1].trim();
    const colonSplit = content.split(/:\s+/);
    let title = generateNoteTitle(content);
    let body = content;

    if (colonSplit.length >= 2 && colonSplit[0].length <= 42) {
      title = colonSplit[0].trim();
      body = colonSplit.slice(1).join(': ').trim();
    }

    const { category, tags } = autoCategorizeNote(title, body);
    const now = new Date().toISOString();
    const note: Note = {
      id: generateId(),
      title,
      content: body,
      category,
      tags,
      createdAt: now,
      updatedAt: now,
    };

    return {
      handled: true,
      newNote: note,
      reply: `Saved note "${note.title}" under ${category}.\nTags: ${tags.map((t) => `#${t}`).join(' ')}`,
      actionLabel: 'Open Notes',
      actionTarget: 'notes',
    };
  }

  // 3. Complete task command
  const completeTaskMatch = input.match(
    /^(?:complete\s+task|finish\s+task|mark\s+done|done)\s*[:\-]?\s+(.+)$/i
  );
  if (completeTaskMatch) {
    const query = completeTaskMatch[1].trim().toLowerCase();
    const match = workspace.tasks.find(
      (t) => !t.completed && t.title.toLowerCase().includes(query)
    );
    if (match) {
      return {
        handled: true,
        completedTaskId: match.id,
        reply: `Marked "${match.title}" as completed.`,
        actionLabel: 'Open Tasks',
        actionTarget: 'tasks',
      };
    }
    return {
      handled: true,
      reply: `I couldn't find a pending task matching "${completeTaskMatch[1].trim()}".`,
      actionLabel: 'View Tasks',
      actionTarget: 'tasks',
    };
  }

  // 4. Show tasks command
  if (
    /^(?:show|list|view|get|what\s+are)\s+(?:my\s+)?(?:pending\s+|completed\s+|all\s+)?tasks(?:\s*\?)?$/i.test(
      input
    ) ||
    /^pending\s+tasks$/i.test(input) ||
    /^completed\s+tasks$/i.test(input)
  ) {
    const lower = input.toLowerCase();
    const filter = lower.includes('completed')
      ? 'completed'
      : lower.includes('all')
        ? 'all'
        : 'pending';

    const items = workspace.tasks.filter((t) =>
      filter === 'completed' ? t.completed : filter === 'pending' ? !t.completed : true
    );

    if (items.length === 0) {
      return {
        handled: true,
        reply:
          filter === 'pending'
            ? 'You have no pending tasks right now.'
            : filter === 'completed'
              ? 'No completed tasks yet.'
              : 'Your task list is empty. Try: "Add task: Buy groceries tomorrow".',
        actionLabel: 'Open Tasks',
        actionTarget: 'tasks',
      };
    }

    const lines = items.slice(0, 12).map((t) => {
      const state = t.completed ? '[x]' : '[ ]';
      const due = t.dueDate ? ` · Due ${t.dueDate}` : '';
      return `${state} ${t.title} (${t.priority}${due})`;
    });
    const more = items.length > 12 ? `\n...and ${items.length - 12} more.` : '';

    return {
      handled: true,
      reply: `Your ${filter} tasks (${items.length}):\n${lines.join('\n')}${more}`,
      actionLabel: 'Open Tasks',
      actionTarget: 'tasks',
    };
  }

  // 5. Summarize my notes command
  if (
    /^(?:summarize|summary\s+of|recap)\s+(?:all\s+)?(?:my\s+)?notes(?:\s*\?)?$/i.test(input) ||
    /^summarize\s+notes$/i.test(input)
  ) {
    if (workspace.notes.length === 0) {
      return {
        handled: true,
        reply: 'You have no saved notes to summarize yet. Try: "Save note: Your note text".',
        actionLabel: 'Open Notes',
        actionTarget: 'notes',
      };
    }

    const blocks = workspace.notes.slice(0, 6).map((note) => {
      const bullets = summarizeNoteLocally(note.content, 2);
      const bulletText = bullets.map((b) => `  • ${b}`).join('\n');
      return `${note.title} (${note.category}):\n${bulletText}`;
    });

    const extra =
      workspace.notes.length > 6 ? `\n\n+${workspace.notes.length - 6} more notes saved.` : '';

    return {
      handled: true,
      reply: `Offline summary of your notes (${workspace.notes.length} total):\n\n${blocks.join('\n\n')}${extra}`,
      actionLabel: 'Open Notes',
      actionTarget: 'notes',
    };
  }

  // 6. Search / show notes
  const findNoteMatch = input.match(/^(?:find|search)\s+notes?\s*[:\-]?\s+(.+)$/i);
  if (findNoteMatch) {
    const query = findNoteMatch[1].trim().toLowerCase();
    const matches = workspace.notes.filter(
      (n) =>
        n.title.toLowerCase().includes(query) ||
        n.content.toLowerCase().includes(query) ||
        n.category.toLowerCase().includes(query) ||
        n.tags.some((t) => t.toLowerCase().includes(query))
    );
    if (matches.length === 0) {
      return {
        handled: true,
        reply: `No notes found matching "${findNoteMatch[1].trim()}".`,
        actionLabel: 'Open Notes',
        actionTarget: 'notes',
      };
    }
    const list = matches
      .slice(0, 8)
      .map((n) => `• ${n.title} (${n.category})`)
      .join('\n');
    return {
      handled: true,
      reply: `Found ${matches.length} matching note${matches.length === 1 ? '' : 's'}:\n${list}`,
      actionLabel: 'Open Notes',
      actionTarget: 'notes',
    };
  }

  if (/^(?:show|list|view)\s+(?:my\s+)?notes(?:\s*\?)?$/i.test(input)) {
    if (workspace.notes.length === 0) {
      return {
        handled: true,
        reply: 'No notes saved yet. Try: "Save note: Prepare ideas for next week".',
        actionLabel: 'Open Notes',
        actionTarget: 'notes',
      };
    }
    const list = workspace.notes
      .slice(0, 10)
      .map((n) => `• ${n.title} (${n.category})`)
      .join('\n');
    return {
      handled: true,
      reply: `Your saved notes (${workspace.notes.length}):\n${list}`,
      actionLabel: 'Open Notes',
      actionTarget: 'notes',
    };
  }

  const isPashto =
    /[ښږځڅڼړټډېۍؤ]/.test(input) ||
    /(?:څنګه|پښتو|ستا\s+نوم|مننه|خدای\s+پامان|څوک\s+یې|جوړ\s+یې|ښه\s+یم|ډېر\s+ښه|وخت\s+څو|ولټوه|په\s+یوټیوب|په\s+ګوګل|سلام\s+ملګریه|ټوکه|کومک)/.test(
      input
    );
  const hasUrduScript = !isPashto && /[\u0600-\u06FF]/.test(input);
  const isRomanUrduEarly =
    !isPashto &&
    !hasUrduScript &&
    /\b(yaar|yar|bhai|kaise|kaisi|kya|haal|hal|naam|nam|shukriya|meherbani|theek|thik|haan|han|nahi|nai|nahin|acha|accha|bahut|bohot|maza|mazak|baat|batao|bata|karo|kar|rahe|rahi|raha|hoon|hun|hai|hain|mera|meri|mere|tum|aap|ap|mujhe|mujhko|koi|aur|phir|khuda|allah|hafiz|salam|salaam|aoa|assalam|waqt|tareekh|aaj|kal|dost|zindagi|kaam|kitna|masla|sawal|parhai|padhai|neend|bukhar|dard|youtube|google|kholo|search)\b/i.test(
      input
    );

  // 6b. Creator identity & Adnan Saeed biography (EXACT requested facts ONLY — online AND offline!)
  const adnanBioPattern =
    /(who\s+is\s+adnan(?:\s+saeed)?|about\s+adnan(?:\s+saeed)?|tell\s+me\s+about\s+adnan|adnan\s+saeed\s+(?:kaun|kon)\s+hai|adnan\s+saeed\s+ke\s+bare\s+mein|عدنان\s*سعید\s*کون\s*ہے|عدنان\s*سعید\s*کے\s*بارے\s*میں|عدنان\s*سعید\s*څوک\s*دی|عدنان\s*سعید\s*په\s*اړه)/i;
  if (adnanBioPattern.test(input)) {
    return {
      handled: true,
      reply: isPashto
        ? 'زه **عدنان سعید** ډیولپ کړی یم، چې پخپله یو ډېر هوښیار او جینئس شخصیت دی — هغه په **2023** کې میټرک وکړ، بیا یې **2 کلن میډیکل ټیکنیشن ډیپلومه** بشپړه کړه، په منځ کې یې **1 کال ډراپ** وکړ، په **2026** کې یې ایف ایس سي پاس کړه، او بیا یې وروسته په **BS Cyber Security** کې داخله واخیسته چیرته چې اوس یې زده کړې روانې دي.'
        : hasUrduScript || isRomanUrduEarly
          ? 'Mujhe **Adnan Saeed** ne develop kiya hai, jo khud ekdum genius hain — unhon ne **2023** mein Matric kiya, phir **2-saal ka Medical Technician diploma** kiya, beech mein **1 saal drop** kiya, **2026** mein FSc clear ki, aur phir uske baad **BS Cyber Security** mein admission liya jahan ab unki study jari hai.'
          : 'I was developed by **Adnan Saeed**, a true genius — he completed Matric in **2023**, earned a **2-year Medical Technician diploma**, took a **1-year gap** in between, cleared FSc in **2026**, and then enrolled in **BS Cyber Security**, where he is currently studying.',
    };
  }

  const creatorPattern =
    /(who\s+(?:designed|created|made|built|developed)\s+(?:you|this|off?\.?ai)|your\s+(?:creator|designer|developer|maker|owner|author)|kis\s*ne\s+(?:design|banaya|bnaya|create|tayyar|develop)|tumhe[n]?\s+kis\s*ne|aap\s*ko\s+kis\s*ne|tumhara\s+(?:creator|malik|designer|developer)|(?:تمہیں|آپ\s*کو|تجھے)\s+کس\s+نے|کس\s+نے\s+(?:بنایا|ڈویلپ|ڈیزائن|تیار)|کسنے\s+(?:بنایا|ڈویلپ|ڈیزائن)|تمہارا\s+(?:ڈویلپر|ڈیزائنر|مالک|خالق)|چا\s+(?:جوړ|ډیولپ|ډیزاین)|ته\s+چا\s+جوړ)/i;
  if (creatorPattern.test(input)) {
    return {
      handled: true,
      reply: isPashto
        ? 'زه **عدنان سعید** ډیولپ کړی یم، چې پخپله یو ډېر هوښیار او جینئس شخصیت دی — هغه په **2023** کې میټرک وکړ، بیا یې **2 کلن میډیکل ټیکنیشن ډیپلومه** بشپړه کړه، په منځ کې یې **1 کال ډراپ** وکړ، په **2026** کې یې ایف ایس سي پاس کړه، او بیا یې وروسته په **BS Cyber Security** کې داخله واخیسته چیرته چې اوس یې زده کړې روانې دي.'
        : hasUrduScript || isRomanUrduEarly
          ? 'Mujhe **Adnan Saeed** ne develop kiya hai, jo khud ekdum genius hain — unhon ne **2023** mein Matric kiya, phir **2-saal ka Medical Technician diploma** kiya, beech mein **1 saal drop** kiya, **2026** mein FSc clear ki, aur phir uske baad **BS Cyber Security** mein admission liya jahan ab unki study jari hai.'
          : 'I was developed by **Adnan Saeed**, a true genius — he completed Matric in **2023**, earned a **2-year Medical Technician diploma**, took a **1-year gap** in between, cleared FSc in **2026**, and then enrolled in **BS Cyber Security**, where he is currently studying.',
    };
  }

  // Quick navigation shortcuts for views
  if (/(?:open|show)\s+(?:features|capabilities)|فیچرز\s+دکھاؤ/i.test(input)) {
    return {
      handled: true,
      reply: hasUrduScript || isRomanUrduEarly ? 'Features page khol raha hoon — neeche button dabayein.' : 'Opening OFF.Ai Features.',
      actionLabel: 'Open Features',
      actionTarget: 'features',
    };
  }
  if (/(?:jazzcash|easypaisa|payment\s+(?:check|verify|detector)|fake\s+screenshot|receipt\s+check|پیمنٹ\s+چیک)/i.test(input)) {
    return {
      handled: true,
      reply: hasUrduScript || isRomanUrduEarly
        ? '**Payment Check** khol raha hoon — yahan JazzCash ya EasyPaisa screenshot upload karke fake ya real transaction clues check kar sakte hain.'
        : 'Opening **Payment Check** — upload a JazzCash, EasyPaisa, or bank screenshot to detect editing or simulation clues.',
      actionLabel: 'Open Payment Check',
      actionTarget: 'payment-check',
    };
  }
  if (/(?:open|use)\s+(?:4k|enhancer|upscale)|تصویر\s+صاف\s+کرو|4k\s+انہینس/i.test(input)) {
    return {
      handled: true,
      reply: hasUrduScript || isRomanUrduEarly
        ? '**4K Face-Preserving Enhancer** khol raha hoon — neeche button dabayein.'
        : 'Opening the **4K Face-Preserving Enhancer** — enhance any photo up to 4K offline without changing the face.',
      actionLabel: 'Open 4K Enhancer',
      actionTarget: 'enhancer',
    };
  }

  // Offline quick translation command (EN <-> UR <-> Roman Urdu <-> PS)
  const trToUr = input.match(/^translate\s+(.+?)\s+(?:to|into)\s+urdu$/i);
  const trToEn = input.match(/^translate\s+(.+?)\s+(?:to|into)\s+english$/i);
  const trUrCmd = input.match(/^(.+?)\s+(?:کا\s+)?(?:اردو|انگلش)\s+میں\s+ترجمہ(?:\s+کرو)?$/i);
  if ((trToUr || trToEn || trUrCmd) && !geminiOnlineEnabled) {
    const target = trToUr || (trUrCmd && /اردو/.test(input)) ? 'ur' : 'en';
    const phrase = (trToUr?.[1] ?? trToEn?.[1] ?? trUrCmd?.[1] ?? '').trim();
    const res = translateOffline(phrase, target);
    if (res.translated) {
      return {
        handled: true,
        reply: `**${target === 'ur' ? 'Urdu' : 'English'} Translation (Offline):**\n${res.translated}\n\n_${res.note}_`,
      };
    }
    return {
      handled: true,
      reply: res.note,
    };
  }

  // 6c. Action commands: LIVE YouTube search (fetches real videos inside chat!), Google search, Camera / Notes / Tasks / Voice Notes
  const ytPsMatch = input.match(
    /(?:په\s+)?(?:یوټیوب|یوٹیوب)\s+(?:کې|باندې)?\s*(.+?)\s*(?:ولټوه|سرچ\s+کړه|وپلټه|خلاص\s+کړه|وغږوه|چلوه)$/i
  );
  const ytUrMatch = input.match(
    /(?:یوٹیوب|یو\s*ٹیوب)\s+(?:پر|پہ|پے|میں)\s+(.+?)\s+(?:سرچ\s+کرو|سرچ\s+کریں|تلاش\s+کرو|ڈھونڈو|چلاؤ|لگاؤ|دکھاؤ|کھولو)$/i
  );
  const ytUrMatchAlt = input.match(/(?:یوٹیوب|یو\s*ٹیوب|یوټیوب)\s+(?:سرچ|پر|پہ|پے|کې)\s*[:\-]?\s*(.+)$/i);
  const ytRomanMatch = input.match(
    /youtube\s+(?:pe|par|pay|per|mein)\s+(.+?)(?:\s+(?:search|dhoondo|lagao|chalao|dikhao|kholo|ja\s+ke\s+search)(?:\s+karo)?)?$/i
  );
  const ytEnMatch = input.match(
    /(?:search|play|find|look\s+up)\s+(.+?)\s+on\s+youtube$/i
  );
  const ytDirectMatch = input.match(/^youtube\s*[:\-]\s*(.+)$/i);

  const ytQuery = (
    ytPsMatch?.[1] ??
    ytUrMatch?.[1] ??
    ytEnMatch?.[1] ??
    ytRomanMatch?.[1] ??
    ytDirectMatch?.[1] ??
    ytUrMatchAlt?.[1] ??
    ''
  )
    .replace(/(?:سرچ\s+کرو|سرچ\s+کړه|سرچ|تلاش\s+کرو|ولټوه|search\s+karo|search)$/i, '')
    .trim();

  if (ytQuery) {
    return {
      handled: true,
      youtubeSearchQuery: ytQuery,
      reply: isPashto
        ? `په یوټیوب کې د **"${ytQuery}"** پایلې لټوم...`
        : hasUrduScript || isRomanUrduEarly
          ? `YouTube par **"${ytQuery}"** search kar raha hoon...`
          : `Searching YouTube for **"${ytQuery}"**...`,
    };
  }

  if (/^(?:open\s+youtube|youtube\s+kholo|یوٹیوب\s+کھولو|یو\s*ٹیوب\s+کھولو|یوټیوب\s+خلاص\s+کړه)$/i.test(input)) {
    return {
      handled: true,
      youtubeSearchQuery: 'trending videos pakistan',
      reply: hasUrduScript || isRomanUrduEarly
        ? 'YouTube ki taza videos nikal raha hoon...'
        : 'Fetching popular videos from YouTube...',
    };
  }

  const googleUrMatch = input.match(
    /(?:گوگل)\s+(?:پر|پہ|پے|میں)\s+(.+?)(?:\s+(?:سرچ\s+کرو|سرچ|تلاش\s+کرو|ڈھونڈو))?$/i
  );
  const googleRomanMatch = input.match(
    /google\s+(?:pe|par|pay|per|mein)\s+(.+?)(?:\s+(?:search|dhoondo)(?:\s+karo)?)?$/i
  );
  const googleEnMatch = input.match(/(?:search|google|look\s+up)\s+(.+?)\s+on\s+google$/i);
  const googleQuery = (googleUrMatch?.[1] ?? googleEnMatch?.[1] ?? googleRomanMatch?.[1] ?? '')
    .replace(/(?:سرچ\s+کرو|سرچ|تلاش\s+کرو|search\s+karo|search)$/i, '')
    .trim();

  if (googleQuery) {
    const url = `https://www.google.com/search?q=${encodeURIComponent(googleQuery)}`;
    return {
      handled: true,
      reply: hasUrduScript
        ? `گوگل پر **"${googleQuery}"** سرچ کرنے کے لیے نیچے بٹن دبائیں:`
        : isRomanUrduEarly
          ? `Google par **"${googleQuery}"** search karne ke liye neeche button dabao:`
          : `Ready to search Google for **"${googleQuery}"** — tap below:`,
      externalUrl: url,
      externalLabel: hasUrduScript ? 'گوگل کھولیں' : 'Open Google',
    };
  }

  if (/(?:open\s+voice\s+note|voice\s+note\s+kholo|وائس\s+نوٹ\s+کھولو|غږیز\s+یادښت)/i.test(input)) {
    return {
      handled: true,
      reply: isPashto
        ? 'د غږیز یادښت (Voice Notes) برخه خلاصوم.'
        : hasUrduScript
          ? 'وائس نوٹ کھولنے کے لیے نیچے بٹن دبائیں — وہاں اردو یا پشتو بول کر انگلش ٹرانسلیشن اور ٹاپک بنا سکتے ہیں۔'
          : 'Tap below to open Voice Notes for Urdu/Pashto-to-English translation and topic writing.',
      actionLabel: hasUrduScript ? 'وائس نوٹ کھولیں' : 'Open Voice Notes',
      actionTarget: 'voice-notes',
    };
  }

  if (/(?:open\s+camera|camera\s+kholo|camera\s+on|کیمرہ\s+کھولو|کیمرہ\s+آن\s+کرو|تصویر\s+بناؤ|کمره\s+خلاص)/i.test(input)) {
    return {
      handled: true,
      reply: isPashto
        ? 'د کمرې خلاصولو لپاره لاندې تڼۍ کېکاږئ.'
        : hasUrduScript
          ? 'کیمرہ کھولنے کے لیے نیچے بٹن دبائیں۔'
          : isRomanUrduEarly
            ? 'Camera kholne ke liye neeche button dabao.'
            : 'Tap below to open the camera.',
      actionLabel: isPashto ? 'کمره خلاص کړئ' : hasUrduScript ? 'کیمرہ کھولیں' : 'Open Camera',
      actionTarget: 'camera',
    };
  }

  if (/(?:open\s+notes|notes\s+kholo|نوٹس\s+کھولو)/i.test(input)) {
    return {
      handled: true,
      reply: hasUrduScript ? 'نوٹس کھولنے کے لیے تیار ہوں۔' : 'Opening your notes.',
      actionLabel: hasUrduScript ? 'نوٹس کھولیں' : 'Open Notes',
      actionTarget: 'notes',
    };
  }

  if (/(?:open\s+tasks|tasks\s+kholo|ٹاسک\s+کھولو)/i.test(input)) {
    return {
      handled: true,
      reply: hasUrduScript ? 'ٹاسک لسٹ کھولنے کے لیے تیار ہوں۔' : 'Opening your tasks.',
      actionLabel: hasUrduScript ? 'ٹاسک کھولیں' : 'Open Tasks',
      actionTarget: 'tasks',
    };
  }

  // 6d. Explicit "Offline problem: ..." command always runs locally without internet
  if (/^offline\s+problem\s*[:\-]/i.test(input)) {
    const solved = solveOfflineProblem(input, hasUrduScript || isRomanUrduEarly);
    if (solved) {
      return { handled: true, reply: solved };
    }
    return {
      handled: true,
      reply: hasUrduScript
        ? 'میں آف لائن math (`(25+15)*4`, `2x + 4 = 10`, `15% of 200`)، unit convert (`10 km to miles`)، اور phone/wifi/study/health کے مسائل حل کر سکتا ہوں۔'
        : isRomanUrduEarly
          ? 'Offline problem solver ne try kiya — math (`(25+15)*4`, `2x + 4 = 10`, `15% of 200`), unit convert (`10 km to miles`), ya phone/wifi/study/health problem clearly likho.'
          : 'I can solve offline problems like math (`(25+15)*4`, `2x + 4 = 10`, `sqrt(144)`), percentages (`15% of 200`), unit conversions (`10 km to miles`, `37 c to f`), averages (`average of 10, 20, 30`), or everyday phone/Wi-Fi/study/health questions.',
    };
  }

  // 7. If Gemini Online mode is enabled, pass general conversation/questions to Gemini!
  if (geminiOnlineEnabled) {
    return { handled: false };
  }

  // 8. FULL OFFLINE CONVERSATIONAL CHATBOT (Pashto + Urdu Script + Roman Urdu + English!)
  const lower = input.toLowerCase();
  const isRomanUrdu = isRomanUrduEarly;

  // Try the Offline Problem Solver automatically for math, equations, conversions & practical Q&A
  const offlineSolved = solveOfflineProblem(input, hasUrduScript || isRomanUrdu || isPashto);
  if (offlineSolved) {
    return {
      handled: true,
      reply: offlineSolved,
    };
  }

  // Pashto (پښتو) full conversational offline replies
  if (isPashto) {
    if (/(?:سلام|څنګه\s*یې|څنګه\s*یاست|جوړ\s*یې|تاسو\s*څنګه)/i.test(input)) {
      return {
        handled: true,
        reply: pickRandom([
          'وعلیکم سلام وروره! زه بیخي ښه یم، مننه. ته څنګه یې؟ نن ورځ دې څنګه روانه ده؟',
          'سلام ملګریه! ډېر خوشحاله شوم چې خبرې راسره کوې. ووایه څه حال دی؟',
        ]),
      };
    }
    if (/(?:ستا\s*نوم|څوک\s*یې|ته\s*څوک)/i.test(input)) {
      return {
        handled: true,
        reply: 'زما نوم **OFF.Ai** دی! زه ستا شخصي ډیجیټل اسسټنټ یم او ما **عدنان سعید** ډیولپ کړی یم. نن په څه خبرې وکړو؟',
      };
    }
    if (/(?:مننه|مهرباني|ډېره\s*مننه|شکریه)/i.test(input)) {
      return {
        handled: true,
        reply: 'هیڅ خبره نه ده ملګریه! هر وخت چې څه مرسته پکار وي، بس ووایه.',
      };
    }
    if (/(?:خدای\s*پامان|په\s*مخه\s*دې\s*ښه|ښه\s*شپه)/i.test(input)) {
      return {
        handled: true,
        reply: 'خدای پامان! خپل خیال ساته، بیا به خبرې کوو.',
      };
    }
    if (/(?:ټوکه|خندا|مزاق)/i.test(input)) {
      return {
        handled: true,
        reply: 'یو ملګري بل ته وویل: "زما په ذهن کې ډېر ښه پلانونه راځي!" بل وپوښتل: "بیا څه کوې؟" ویل: "بس راشي او بېرته ولاړ شي!"',
      };
    }
    if (/(?:وخت|څو\s*بجې)/i.test(input)) {
      const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      return {
        handled: true,
        reply: `اوس وخت ${nowTime} دی.`,
      };
    }
    if (/(?:ښه\s*یم|جوړ\s*یم|الحمدلله)/i.test(input)) {
      return {
        handled: true,
        reply: 'ماشاءالله، ډېر خوشحاله شوم! ووایه نن د څه په اړه خبرې وکړو یا کوم کار درته وکړم؟',
      };
    }
    return {
      handled: true,
      reply:
        'زه اوس په **آف لاین موډ** کې یم. ساده خبرې، حساب، ټاسکونه، نوټونه، او د وخت/نېټې پوښتنې دلته کولی شم — خو د ژورو ځوابونو، بشپړې ژباړې، یوټیوب سرچ، او کوډینګ لپاره مهرباني وکړئ آنلاین شئ او **Gemini Online** چالان کړئ.',
    };
  }

  // Help / what can you do
  if (
    /^(?:help|commands|\?|مدد)$/i.test(input) ||
    /what\s+can\s+you\s+do|kya\s+kar\s+sakte|کیا\s+کر\s+سکتے|کمانڈ/i.test(lower)
  ) {
    return {
      handled: true,
      reply: hasUrduScript || isRomanUrdu
        ? [
            'Main **OFF.Ai** hoon! Mujhe **Adnan Saeed** ne develop kiya hai. Offline mein yeh sab kar sakta hoon:',
            '• Friendly Roman Urdu chat, jokes, time/date, aur math/unit conversions',
            '• Quick offline Urdu ↔ English translation aur PDF/DOCX export',
            '• Tasks, Smart Notes, Voice Notes, Payment Check, aur 4K Face-Preserving Enhancer',
            '• Dev-C++ starter code aur teacher-style CS diagrams',
          ].join('\n')
        : [
            'I\'m **OFF.Ai**, your AI Digital Assistant developed by **Adnan Saeed**! Even offline I can help with:',
            '• Natural small-talk, jokes, time/date, and creator/developer info',
            '• Quick offline Urdu ↔ English phrase translation & PDF/DOCX export',
            '• Math, equations, percentages, unit conversions & starter Dev-C++ code',
            '• Smart Notes, Voice Notes, Tasks, Payment Check, and 4K Face-Preserving Enhancer',
          ].join('\n'),
      actionLabel: 'View All Features',
      actionTarget: 'features',
    };
  }

  // Identity / name
  if (
    /(who\s+are\s+you|what\s+is\s+your\s+name|your\s+name|tumhara\s+naam|aapka\s+naam|naam\s+kya|kaun\s+ho|تم\s+کون\s+ہو|آپ\s+کون\s+ہیں|تمہارا\s+نام|آپ\s+کا\s+نام|نام\s+کیا\s+ہے)/i.test(
      input
    )
  ) {
    return {
      handled: true,
      reply: hasUrduScript || isRomanUrdu
        ? 'Mera naam **OFF.Ai** hai! Main tumhara **AI Digital Assistant** hoon aur mujhe **Adnan Saeed** ne develop kiya hai. Batao aaj kya help chahiye?'
        : 'I\'m **OFF.Ai**, your **AI Digital Assistant**, developed by **Adnan Saeed**. How can I help you today?',
    };
  }

  // Offline Dev-C++ starter code / Teacher mode sample
  if (/dev[\s-]*c\+\+|hello\s+world\s+c\+\+|c\+\+\s+program/i.test(input)) {
    return {
      handled: true,
      reply: [
        'Here is a clean, ready-to-run **Dev-C++** starter program (copy, save as `main.cpp`, press **F11** to compile & run):',
        '',
        '```cpp',
        '#include <iostream>',
        'using namespace std;',
        '',
        'int main() {',
        '    string name;',
        '    cout << "Enter your name: ";',
        '    getline(cin, name);',
        '    cout << "Welcome to OFF.Ai, " << name << "!" << endl;',
        '    return 0;',
        '}',
        '```',
        'Turn on **Gemini Online** for custom, complete C++ / VS Code projects.',
      ].join('\n'),
    };
  }

  if (/(?:teach|explain)\s+(?:for\s+)?loop|لوپ\s+سمجھاؤ/i.test(input)) {
    return {
      handled: true,
      reply: [
        '**Teacher Mode — How a `for` Loop Works:**',
        '',
        '```',
        '[Start: i = 1] --> [Check: i <= 5 ?] --Yes--> [Run Body] --> [i++] --+',
        '                         |                                            |',
        '                        No                                            |',
        '                         v                                            |',
        '                      [Exit] <----------------------------------------+',
        '```',
        '• **Initialization:** `int i = 1` sets the starting counter.',
        '• **Condition:** `i <= 5` checks whether to keep repeating.',
        '• **Update:** `i++` moves to the next step each turn.',
        'Turn on **Gemini Online** for full interactive lessons with diagrams on any subject.',
      ].join('\n'),
    };
  }

  // Time & Date
  if (/\b(what\s+time|current\s+time|waqt|kitne\s+baje|time\s+kya)\b|وقت\s+کیا|کتنے\s+بجے|ٹائم\s+کیا/i.test(input)) {
    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    return {
      handled: true,
      reply: hasUrduScript || isRomanUrdu
        ? `Abhi waqt ${nowTime} ho raha hai.`
        : `It's currently ${nowTime}.`,
    };
  }

  if (/\b(what\s+date|today'?s\s+date|tareekh|aaj\s+kya\s+din|aaj\s+ki\s+tareekh|which\s+day)\b|تاریخ\s+کیا|آج\s+کیا\s+دن|آج\s+کون\s*سا\s+دن/i.test(input)) {
    const nowDate = new Date().toLocaleDateString([], {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
    return {
      handled: true,
      reply: hasUrduScript || isRomanUrdu
        ? `Aaj ${nowDate} hai.`
        : `Today is ${nowDate}.`,
    };
  }

  // Greetings & how are you (Strict Roman Urdu for Urdu script + Roman Urdu)
  if (
    /^(?:hi|hello|hey|yo|salam|salaam|aoa|assalam|assalamu|good\s+(?:morning|afternoon|evening)|ہیلو|ہائے|سلام|السلام\s*علیکم|صبح\s*بخیر|شام\s*بخیر)/i.test(
      input
    ) ||
    /(?:kaise\s+ho|kaisi\s+ho|kya\s+haal|kya\s+hal|how\s+are\s+you|how's\s+it\s+going|sup|whats\s+up|what's\s+up|کیسے\s+ہو|کیسی\s+ہو|کیا\s+حال|کیسے\s+ہیں|حال\s+چال)/i.test(
      input
    )
  ) {
    if (/salam|salaam|aoa|assalam|سلام|السلام/i.test(input)) {
      return {
        handled: true,
        reply: pickRandom([
          'Walaikum Assalam! Main bilkul theek hoon, Alhamdulillah. Tum batao kaise ho? Aaj din kaisa chal raha hai?',
          'Walaikum Assalam yaar! Sab khairiyat hai? Bolo aaj kya help chahiye?',
        ]),
      };
    }
    if (hasUrduScript || isRomanUrdu) {
      return {
        handled: true,
        reply: pickRandom([
          'Hey yaar! Main bilkul fit hoon. Tum sunao, kya haal chaal hain?',
          'Bilkul theek hoon bhai! Bolo aaj kya baat karni hai ya kya kaam karwana hai?',
        ]),
      };
    }
    return {
      handled: true,
      reply: pickRandom([
        'Hey! I\'m doing great, thanks for asking. How\'s your day going?',
        'Hello! Nice to chat with you. What\'s on your mind today?',
        'Hi there! Ready to chat, solve problems, or run quick commands. What are you up to?',
      ]),
    };
  }

  // Jokes / fun
  if (/(?:joke|funny|lateefa|hasao|mazak|bored|bor\s+ho|لطیفہ|ہنساؤ|مذاق|بور\s+ہو)/i.test(input)) {
    const romanJokes = [
      'Ustad: "Homework kyun nahi kiya?"\nShagird: "Sir light chali gayi thi."\nUstad: "Mombatti jala lete!"\nShagird: "Sir machis almari ke upar thi aur mera haath nahi pohanch raha tha!"',
      'Dost: "Yaar mere dimaag mein bahut ache ideas aate hain."\nDoosra dost: "Phir?"\nDost: "Bas aa ke wapas chale jaate hain!"',
      'Mareez: "Doctor sahab, mujhe bhoolne ki bimari ho gayi hai."\nDoctor: "Ye kab se hai?"\nMareez: "Kya kab se hai?"',
    ];
    const enJokes = [
      'Why do programmers prefer dark mode? Because light attracts bugs!',
      'I told my computer I needed a break, and now it won\'t stop sending me Kit-Kat ads.',
      'Why did the coffee file a police report? It got mugged!',
    ];
    return {
      handled: true,
      reply: hasUrduScript || isRomanUrdu ? pickRandom(romanJokes) : pickRandom(enJokes),
    };
  }

  // Poetry / motivation / good quote
  if (/(?:poetry|shair|sher|shayari|quote|motivat|شعر|شاعری|اچھی\s+بات|حوصلہ|موٹیویشن)/i.test(input)) {
    return {
      handled: true,
      reply: hasUrduScript || isRomanUrdu
        ? pickRandom([
            'Chhota sa qadam bhi rukne se behtar hai — bas lagay raho yaar, kamyabi zaroor milti hai.',
            'Mushkil waqt hamesha nahi rehta, lekin mazboot log hamesha aage nikal jaate hain.',
            'Khudi ko kar buland itna ke har taqdeer se pehle, Khuda bande se khud pooche bata teri raza kya hai.',
          ])
        : pickRandom([
            'Small consistent steps beat giant plans that never start. Keep going!',
            'Every tough problem is just a puzzle waiting for one clear step at a time.',
          ]),
    };
  }

  // Sad / stressed / tired
  if (/(?:sad|upset|stressed|tired|udas|pareshaan|pareshan|thak|tension|اداس|پریشان|تھک|ٹینشن|موڈ\s+خراب)/i.test(input)) {
    return {
      handled: true,
      reply: hasUrduScript || isRomanUrdu
        ? 'Aisa mehsoos hona bilkul normal hai yaar. Thoda sans lo, ek glass paani piyo, aur ek waqt mein sirf ek chota step lo. Dil halka karna ho toh bolo, main sun raha hoon.'
        : 'That sounds tough, and it\'s okay to feel that way. Take a short breather, drink some water, and tackle one small step at a time. Want to talk about it?',
    };
  }

  // Gratitude
  if (/(?:thanks|thank\s+you|thx|shukriya|meherbani|jazakallah|شکریہ|مہربانی|جزاک\s*اللہ|بہت\s+اچھا|شاباش)/i.test(input)) {
    return {
      handled: true,
      reply: hasUrduScript || isRomanUrdu
        ? pickRandom([
            'Koi baat nahi yaar! Hamesha hazir hoon. Aur kuch chahiye ho toh batao!',
            'Shukriya bhai! Khush raho, jab bhi zaroorat ho bas bula lena.',
          ])
        : pickRandom([
            'You\'re very welcome! Let me know anytime you need anything else.',
            'Happy to help! What should we talk about next?',
          ]),
    };
  }

  // Goodbye
  if (/(?:bye|goodbye|see\s+ya|good\s+night|allah\s+hafiz|khuda\s+hafiz|so\s+raha|اللہ\s+حافظ|خدا\s+حافظ|شب\s+بخیر|الوداع)/i.test(input)) {
    return {
      handled: true,
      reply: hasUrduScript || isRomanUrdu
        ? 'Allah Hafiz! Apna khayal rakhna, phir milte hain.'
        : 'Take care! Catch you later whenever you want to chat.',
    };
  }

  // What are you doing
  if (/(?:what\s+are\s+you\s+doing|kya\s+kar\s+rahe|kya\s+kar\s+rahi|کیا\s+کر\s+رہے|کیا\s+کر\s+رہی)/i.test(input)) {
    return {
      handled: true,
      reply: hasUrduScript || isRomanUrdu
        ? 'Bas tumse baat karne ke liye ready hoon! Tum batao aaj ka kya plan hai?'
        : 'Right here waiting to chat with you! What are you up to today?',
    };
  }

  // Doing well / mood good
  if (/(?:main\s+theek|mein\s+theek|i'?m\s+good|i'?m\s+fine|all\s+good|alhamdulillah|badiya|fit\s+hoon|میں\s+ٹھیک|الحمدللہ|سب\s+ٹھیک|بہت\s+اچھے)/i.test(input)) {
    return {
      handled: true,
      reply: hasUrduScript || isRomanUrdu
        ? 'MashAllah, sun kar khushi hui! Phir batao, aaj kis cheez ke baare mein baat karni hai?'
        : 'Glad to hear that! Anything interesting happening today?',
    };
  }

  // Clean, honest offline fallback — NEVER echoes or repeats the user's question back!
  return {
    handled: true,
    reply: hasUrduScript || isRomanUrdu
      ? 'Main abhi **Offline Mode** mein hoon, is liye is sawal ka mukammal jawab nahi de sakta. Deep answers, live YouTube search, Payment Check, photo analysis, ya coding ke liye internet connect karke **Gemini Online** on kar lein. Offline mein aap Roman Urdu chat, math, Smart Notes, Tasks, Voice Notes, aur 4K Face-Preserving Enhancer use kar sakte hain.'
      : 'I\'m currently in **Offline Mode**, so I can\'t answer this specific question completely right now. Please connect to the internet and turn on **Gemini Online** for detailed answers, live YouTube search, Payment Check, photo analysis, or coding. While offline, you can still chat casually, solve math, manage Smart Notes/Tasks/Voice Notes, or use the 4K Face-Preserving Image Enhancer.',
  };
}

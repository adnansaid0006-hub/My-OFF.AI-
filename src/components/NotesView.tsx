import React, { useMemo, useState } from 'react';
import {
  Check,
  ChevronLeft,
  Copy,
  FileDown,
  FileText,
  Menu,
  Plus,
  Search,
  Sparkles,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { Note, NoteCategory } from '../types/assistant';
import { exportAsDocx, exportAsPdf } from '../utils/docExport';
import { autoCategorizeNote, summarizeNoteLocally } from '../utils/localAssistant';

interface NotesViewProps {
  notes: Note[];
  onCreateNote: (draft: { title: string; content: string }) => Note;
  onUpdateNote: (id: string, updates: { title: string; content: string; summary?: string[] }) => void;
  onDeleteNote: (id: string) => void;
  onOpenMobileMenu: () => void;
}

const CATEGORIES: Array<'All' | NoteCategory> = [
  'All',
  'Work',
  'Study',
  'Personal',
  'Health',
  'General',
];

function formatShortDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString([], { month: 'short', day: 'numeric' });
  } catch {
    return '';
  }
}

export const NotesView: React.FC<NotesViewProps> = ({
  notes,
  onCreateNote,
  onUpdateNote,
  onDeleteNote,
  onOpenMobileMenu,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'All' | NoteCategory>('All');
  const [activeNoteId, setActiveNoteId] = useState<string | null>(notes[0]?.id ?? null);
  const [mobileEditing, setMobileEditing] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [summaryFeedback, setSummaryFeedback] = useState<string | null>(null);
  const [copiedNoteId, setCopiedNoteId] = useState<string | null>(null);

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return notes.filter((note) => {
      const catMatch = selectedCategory === 'All' || note.category === selectedCategory;
      if (!catMatch) return false;
      if (!q) return true;
      return (
        note.title.toLowerCase().includes(q) ||
        note.content.toLowerCase().includes(q) ||
        note.category.toLowerCase().includes(q) ||
        note.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [notes, searchQuery, selectedCategory]);

  const activeNote = useMemo(
    () => notes.find((n) => n.id === activeNoteId) ?? null,
    [notes, activeNoteId]
  );

  const liveAutoTag = useMemo(() => {
    if (!activeNote) return null;
    return autoCategorizeNote(activeNote.title, activeNote.content);
  }, [activeNote]);

  const handleNewNote = () => {
    const created = onCreateNote({
      title: '',
      content: '',
    });
    setActiveNoteId(created.id);
    setMobileEditing(true);
    setSummaryFeedback(null);
    setConfirmDeleteId(null);
  };

  const handleSelectNote = (id: string) => {
    setActiveNoteId(id);
    setMobileEditing(true);
    setSummaryFeedback(null);
    setConfirmDeleteId(null);
  };

  const handleQuickSummarize = () => {
    if (!activeNote) return;
    if (!activeNote.content.trim()) {
      setSummaryFeedback('Write a few lines first to extract key bullet points.');
      return;
    }
    const bullets = summarizeNoteLocally(activeNote.content, 4);
    onUpdateNote(activeNote.id, {
      title: activeNote.title,
      content: activeNote.content,
      summary: bullets,
    });
    setSummaryFeedback(
      `Extracted ${bullets.length} key point${bullets.length === 1 ? '' : 's'} locally.`
    );
  };

  const handleDeleteConfirm = (id: string) => {
    const remaining = notes.filter((n) => n.id !== id);
    onDeleteNote(id);
    setConfirmDeleteId(null);
    setSummaryFeedback(null);
    if (activeNoteId === id) {
      setActiveNoteId(remaining[0]?.id ?? null);
      setMobileEditing(false);
    }
  };

  return (
    <div className="flex h-full flex-col bg-[#07090d]">
      {/* Header */}
      <header className="flex h-16 shrink-0 items-center justify-between border-b border-slate-800/70 px-4 sm:px-6 bg-[#07090d]/80 backdrop-blur-md">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="md:hidden flex h-9 w-9 items-center justify-center rounded-lg text-slate-300 hover:bg-slate-800/70"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div>
            <h1 className="text-[15px] font-semibold tracking-tight text-slate-100">
              Smart Notes
            </h1>
            <p className="text-xs text-slate-400">
              <span className="font-mono tabular-nums">{notes.length}</span> saved · Auto-tagged
              offline
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleNewNote}
          className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-br from-teal-400 to-sky-400 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:brightness-110 transition-all"
        >
          <Plus className="h-4 w-4 stroke-[2.2]" />
          <span>New Note</span>
        </button>
      </header>

      {/* Split Workspace */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left column: Search, Filters, Notes List */}
        <section
          className={`${
            mobileEditing ? 'hidden md:flex' : 'flex'
          } w-full md:w-[320px] lg:w-[356px] shrink-0 flex-col border-r border-slate-800/70 bg-[#0a0e15]`}
        >
          {/* Search input */}
          <div className="p-3 border-b border-slate-800/60 space-y-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search notes or tags..."
                className="w-full rounded-xl bg-[#111824] py-2 pl-9 pr-8 text-sm text-slate-100 placeholder:text-slate-500 ring-1 ring-slate-800 focus:outline-none focus:ring-teal-400/45 transition-all"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Category filter tabs */}
            <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
              {CATEGORIES.map((category) => {
                const active = selectedCategory === category;
                return (
                  <button
                    key={category}
                    type="button"
                    onClick={() => setSelectedCategory(category)}
                    className={`shrink-0 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                      active
                        ? 'bg-teal-500/18 text-teal-200 ring-1 ring-teal-400/30'
                        : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
                    }`}
                  >
                    {category}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Note items */}
          <div className="flex-1 overflow-y-auto divide-y divide-slate-800/50">
            {filteredNotes.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center p-6 text-center">
                <FileText className="h-8 w-8 text-slate-600 mb-3" />
                <p className="text-sm font-medium text-slate-300">
                  {notes.length === 0 ? 'No notes yet' : 'No matching notes'}
                </p>
                <p className="mt-1 text-xs text-slate-500 max-w-[220px]">
                  {notes.length === 0
                    ? 'Create a note or say "Save note: ..." in Chat Assistant.'
                    : 'Try adjusting your search query or category filter.'}
                </p>
                {notes.length === 0 && (
                  <button
                    type="button"
                    onClick={handleNewNote}
                    className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-medium text-teal-300 hover:bg-slate-700"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Create first note</span>
                  </button>
                )}
              </div>
            ) : (
              filteredNotes.map((note) => {
                const selected = note.id === activeNoteId;
                return (
                  <button
                    key={note.id}
                    type="button"
                    onClick={() => handleSelectNote(note.id)}
                    className={`w-full p-4 text-left transition-colors ${
                      selected
                        ? 'bg-teal-500/8 border-r-2 border-r-teal-400'
                        : 'hover:bg-slate-800/35'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="truncate text-[14px] font-medium text-slate-100">
                        {note.title.trim() || 'Untitled Note'}
                      </h3>
                      <span className="shrink-0 font-mono text-[11px] tabular-nums text-slate-500">
                        {formatShortDate(note.updatedAt)}
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-400">
                      {note.content.trim() || 'Start typing to add content...'}
                    </p>
                    <div className="mt-2 flex items-center gap-1.5 text-[11px] text-slate-500">
                      <span className="font-medium text-teal-300/90">{note.category}</span>
                      {note.tags.length > 0 && (
                        <>
                          <span>·</span>
                          <span className="truncate font-mono">
                            {note.tags
                              .slice(0, 2)
                              .map((t) => `#${t}`)
                              .join(' ')}
                          </span>
                        </>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </section>

        {/* Right column: Editor & Quick Summarize */}
        <section
          className={`${
            mobileEditing ? 'flex' : 'hidden md:flex'
          } flex-1 flex-col bg-[#07090d] overflow-y-auto`}
        >
          {!activeNote ? (
            <div className="flex h-full flex-col items-center justify-center p-8 text-center">
              <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-slate-900 ring-1 ring-slate-800">
                <FileText className="h-5 w-5 text-slate-500" />
              </div>
              <p className="text-sm font-medium text-slate-300">Select or create a note</p>
              <p className="mt-1 max-w-xs text-xs text-slate-500">
                Notes are automatically categorized and tagged based on keywords as you write.
              </p>
            </div>
          ) : (
            <div className="flex h-full flex-col">
              {/* Editor toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/60 px-4 py-2.5 sm:px-6">
                <div className="flex items-center gap-2 min-w-0">
                  <button
                    type="button"
                    onClick={() => setMobileEditing(false)}
                    className="md:hidden inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-slate-300 hover:bg-slate-800"
                  >
                    <ChevronLeft className="h-4 w-4" />
                    <span>Notes</span>
                  </button>
                  <div className="flex items-center gap-1.5 text-xs text-slate-400 min-w-0">
                    <Tag className="h-3.5 w-3.5 shrink-0 text-teal-400/80" />
                    <span className="font-medium text-teal-200">
                      {liveAutoTag?.category ?? activeNote.category}
                    </span>
                    {(liveAutoTag?.tags ?? activeNote.tags).length > 0 && (
                      <>
                        <span className="text-slate-600">·</span>
                        <span className="truncate font-mono text-[11px] text-slate-400">
                          {(liveAutoTag?.tags ?? activeNote.tags).map((t) => `#${t}`).join('  ')}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                  <button
                    type="button"
                    onClick={handleQuickSummarize}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500/14 px-2.5 sm:px-3 py-1.5 text-xs font-medium text-sky-200 ring-1 ring-sky-400/30 hover:bg-sky-500/22 transition-colors"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-sky-300" />
                    <span>Quick Summarize</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      exportAsPdf(
                        activeNote.title || 'OFF.Ai Note',
                        activeNote.content || ''
                      )
                    }
                    title="Export note as PDF"
                    className="inline-flex items-center gap-1 rounded-lg bg-slate-800/90 px-2.5 py-1.5 text-xs font-medium text-slate-200 ring-1 ring-slate-700 hover:bg-slate-700 transition-colors"
                  >
                    <FileDown className="h-3.5 w-3.5 text-sky-300" />
                    <span>PDF</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      void exportAsDocx(
                        activeNote.title || 'OFF.Ai Note',
                        activeNote.content || ''
                      )
                    }
                    title="Export note as DOCX (Word)"
                    className="inline-flex items-center gap-1 rounded-lg bg-slate-800/90 px-2.5 py-1.5 text-xs font-medium text-slate-200 ring-1 ring-slate-700 hover:bg-slate-700 transition-colors"
                  >
                    <FileDown className="h-3.5 w-3.5 text-sky-300" />
                    <span>DOCX</span>
                  </button>

                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(
                          `${activeNote.title}\n\n${activeNote.content}`.trim()
                        );
                        setCopiedNoteId(activeNote.id);
                        setTimeout(
                          () => setCopiedNoteId((p) => (p === activeNote.id ? null : p)),
                          1500
                        );
                      } catch {
                        // Ignore clipboard errors.
                      }
                    }}
                    title="Copy note"
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800/70 hover:text-sky-200 transition-colors"
                  >
                    {copiedNoteId === activeNote.id ? (
                      <Check className="h-4 w-4 text-sky-300" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                  </button>

                  {confirmDeleteId === activeNote.id ? (
                    <div className="flex items-center gap-1.5 rounded-lg bg-slate-900 px-2 py-1 ring-1 ring-rose-500/40">
                      <span className="text-xs text-slate-300">Delete?</span>
                      <button
                        type="button"
                        onClick={() => handleDeleteConfirm(activeNote.id)}
                        className="rounded px-2 py-0.5 text-xs font-medium text-rose-300 hover:bg-rose-500/20"
                      >
                        Yes
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="rounded px-1.5 py-0.5 text-xs text-slate-400 hover:text-slate-200"
                      >
                        No
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(activeNote.id)}
                      aria-label="Delete note"
                      title="Delete note"
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-500/12 hover:text-rose-300 transition-colors"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>

              {/* Editor inputs */}
              <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-4 py-6 sm:px-8">
                <input
                  type="text"
                  value={activeNote.title}
                  onChange={(e) =>
                    onUpdateNote(activeNote.id, {
                      title: e.target.value,
                      content: activeNote.content,
                      summary: activeNote.summary,
                    })
                  }
                  placeholder="Note title..."
                  className="bg-transparent text-2xl font-semibold tracking-tight text-slate-50 placeholder:text-slate-600 focus:outline-none"
                />

                <div className="mt-2 font-mono text-[11px] tabular-nums text-slate-500">
                  Updated {new Date(activeNote.updatedAt).toLocaleString()} ·{' '}
                  {activeNote.content.trim() ? activeNote.content.trim().split(/\s+/).length : 0}{' '}
                  words
                </div>

                {/* Quick Summary Panel */}
                {(activeNote.summary && activeNote.summary.length > 0) || summaryFeedback ? (
                  <div className="animate-fade-up mt-5 rounded-xl bg-[#0d1420] p-4 ring-1 ring-teal-500/25">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-semibold text-teal-200">
                        <Sparkles className="h-3.5 w-3.5 text-teal-300" />
                        <span>Key Takeaways</span>
                      </div>
                      {activeNote.summary && activeNote.summary.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            onUpdateNote(activeNote.id, {
                              title: activeNote.title,
                              content: activeNote.content,
                              summary: undefined,
                            });
                            setSummaryFeedback(null);
                          }}
                          className="text-[11px] text-slate-400 hover:text-slate-200"
                        >
                          Clear
                        </button>
                      )}
                    </div>

                    {summaryFeedback && (
                      <p className="mt-1.5 text-xs text-slate-400">{summaryFeedback}</p>
                    )}

                    {activeNote.summary && activeNote.summary.length > 0 && (
                      <ul className="mt-3 space-y-2">
                        {activeNote.summary.map((point, idx) => (
                          <li
                            key={idx}
                            className="flex items-start gap-2.5 text-[13.5px] leading-relaxed text-slate-200"
                          >
                            <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-teal-400" />
                            <span>{point}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ) : null}

                <textarea
                  value={activeNote.content}
                  onChange={(e) =>
                    onUpdateNote(activeNote.id, {
                      title: activeNote.title,
                      content: e.target.value,
                      summary: activeNote.summary,
                    })
                  }
                  placeholder="Write your note here... Keywords like exam, sprint, workout, or travel will automatically categorize and tag it."
                  className="mt-5 min-h-[280px] flex-1 resize-none bg-transparent text-[15px] leading-relaxed text-slate-200 placeholder:text-slate-600 focus:outline-none"
                />
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

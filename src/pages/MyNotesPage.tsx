import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  CheckCircle2,
  Edit3,
  FileCode2,
  Loader2,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import {
  api,
  formatModelDisplayName,
  type SavedNoteSummary,
} from '../services/api';
import type { RouteId } from '../types/dashboard';

interface MyNotesPageProps {
  onNavigate: (route: RouteId) => void;
  onOpenNote: (noteId: string) => void;
  onNotesChanged: () => void;
}

export const MyNotesPage: React.FC<MyNotesPageProps> = ({
  onNavigate,
  onOpenNote,
  onNotesChanged,
}) => {
  const [notes, setNotes] = useState<SavedNoteSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('All');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');

  const loadNotes = async () => {
    setLoading(true);
    try {
      const res = await api.listNotes();
      setNotes(res.notes);
    } catch {
      // handled by empty state
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNotes();
  }, []);

  const subjects = useMemo(() => {
    const set = new Set(notes.map((n) => n.subject));
    return ['All', ...Array.from(set)];
  }, [notes]);

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return notes.filter((n) => {
      if (subjectFilter !== 'All' && n.subject !== subjectFilter) return false;
      if (!q) return true;
      return (
        n.title.toLowerCase().includes(q) ||
        n.subject.toLowerCase().includes(q) ||
        n.chapter.toLowerCase().includes(q)
      );
    });
  }, [notes, searchQuery, subjectFilter]);

  const handleRenameSave = async (id: string) => {
    if (!editingTitle.trim()) return;
    await api.updateNote(id, { title: editingTitle.trim() });
    setEditingId(null);
    await loadNotes();
    onNotesChanged();
  };

  const handleDeleteNote = async (id: string) => {
    await api.deleteNote(id);
    await loadNotes();
    onNotesChanged();
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-black/8 bg-white p-5 shadow-xs dark:border-white/[0.07] dark:bg-[#151916]">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#84cc16]/15 text-[#4d7c0f] dark:bg-[#a9d155]/15 dark:text-[#bae068]">
            <BookOpen className="h-6 w-6" />
          </div>
          <div>
            <h1 className="font-display text-xl font-bold text-[#141714] dark:text-[#f2f5f0]">
              My Notes Library
            </h1>
            <p className="text-[13px] text-[#5c655b] dark:text-[#98a296]">
              Read, organize, and continue studying your saved notes directly inside Studyproject AI.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('html-notes')}
          className="inline-flex items-center gap-2 rounded-xl bg-[#8eb839] px-4 py-2.5 text-[13px] font-semibold text-[#0f1608] transition-colors hover:bg-[#9ec947] dark:bg-[#b5d95b] dark:hover:bg-[#c3e46d]"
        >
          <Plus className="h-4 w-4" />
          <span>Generate Notes</span>
        </button>
      </div>

      {/* Search & Filter */}
      <div className="space-y-4 rounded-2xl border border-black/8 bg-white p-6 shadow-xs dark:border-white/[0.07] dark:bg-[#151916]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#7c867a]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by chapter or subject..."
              className="h-10 w-full rounded-xl border border-black/10 bg-[#fafbf8] pr-3 pl-9 text-[13px] focus:border-[#7ea632] focus:outline-none dark:border-white/10 dark:bg-[#101411] dark:text-[#f2f5f0]"
            />
          </div>

          <select
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            aria-label="Filter by subject"
            className="h-10 rounded-xl border border-black/10 bg-[#fafbf8] px-3 text-[13px] dark:border-white/10 dark:bg-[#101411] dark:text-[#f2f5f0]"
          >
            {subjects.map((s) => (
              <option key={s} value={s}>
                {s === 'All' ? 'All Subjects' : s}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <div className="flex justify-center py-14">
            <Loader2 className="h-6 w-6 animate-spin text-[#7ea632]" />
          </div>
        ) : filteredNotes.length === 0 ? (
          <div className="rounded-xl border border-dashed border-black/12 py-14 text-center dark:border-white/10">
            <FileCode2 className="mx-auto h-8 w-8 text-[#7c857b]" />
            <p className="mt-3 text-[14px] font-semibold text-[#141714] dark:text-[#f2f5f0]">
              {notes.length === 0
                ? 'No saved notes yet'
                : 'No notes match your search'}
            </p>
            <p className="mt-1 text-[12.5px] text-[#6e776c] dark:text-[#869084]">
              {notes.length === 0
                ? 'Generate your first chapter in HTML Notes Generator to start studying.'
                : 'Try clearing your search or changing the subject filter.'}
            </p>
            {notes.length === 0 && (
              <button
                type="button"
                onClick={() => onNavigate('html-notes')}
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#8eb839] px-4 py-2 text-[12.5px] font-semibold text-[#0f1608] hover:bg-[#9ec947] dark:bg-[#b5d95b]"
              >
                <Plus className="h-4 w-4" />
                <span>Create First Notes</span>
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {filteredNotes.map((n) => (
              <div
                key={n.id}
                className="flex flex-col justify-between rounded-xl border border-black/8 bg-[#fafbf8] p-4 transition-all hover:border-[#8eb839]/40 dark:border-white/[0.06] dark:bg-[#1a1f1b]"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="rounded-full bg-[#edf4de] px-2.5 py-0.5 text-[11px] font-semibold text-[#476418] dark:bg-[#232f1b] dark:text-[#bae068]">
                      {n.subject}
                    </span>
                    <div className="flex items-center gap-2">
                      {Boolean(n.is_completed) && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#e7f6ed] px-2 py-0.5 text-[10.5px] font-semibold text-[#1f633a] dark:bg-[#14291d] dark:text-[#6ee7a0]">
                          <CheckCircle2 className="h-3 w-3" />
                          Completed
                        </span>
                      )}
                      <span className="text-[11px] text-[#7c857b]">
                        {new Date(n.created_at).toLocaleDateString()}
                      </span>
                    </div>
                  </div>

                  {editingId === n.id ? (
                    <div className="mt-2.5 flex items-center gap-1.5">
                      <input
                        type="text"
                        value={editingTitle}
                        onChange={(e) => setEditingTitle(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleRenameSave(n.id);
                        }}
                        className="h-8 flex-1 rounded-lg border border-black/15 bg-white px-2.5 text-[13px] dark:border-white/15 dark:bg-[#101411]"
                      />
                      <button
                        type="button"
                        onClick={() => handleRenameSave(n.id)}
                        className="rounded-lg bg-[#8eb839] p-1.5 text-[#0f1608]"
                        aria-label="Save title"
                      >
                        <Check className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : (
                    <h2
                      onClick={() => onOpenNote(n.id)}
                      className="font-display mt-2.5 cursor-pointer text-[16px] font-bold text-[#141714] hover:underline dark:text-[#f2f5f0]"
                    >
                      {n.title}
                    </h2>
                  )}

                  <div className="mt-1 text-[11.5px] text-[#6e776c] dark:text-[#869084]">
                    {n.provider_used} ({formatModelDisplayName(n.model_used)}) ·{' '}
                    {n.language_pref}
                  </div>
                </div>

                <div className="mt-4 space-y-2.5">
                  <div className="flex items-center justify-between text-[11px] text-[#6e776c] dark:text-[#869084]">
                    <span>Reading progress</span>
                    <span>
                      {n.is_completed ? '100%' : `${n.reading_progress}%`}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/8 dark:bg-white/10">
                    <div
                      className="h-full rounded-full bg-[#8eb839] dark:bg-[#b5d95b]"
                      style={{
                        width: `${n.is_completed ? 100 : n.reading_progress}%`,
                      }}
                    />
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <button
                      type="button"
                      onClick={() => onOpenNote(n.id)}
                      className="rounded-lg bg-[#8eb839] px-3.5 py-1.5 text-[12px] font-semibold text-[#0f1608] hover:bg-[#9ec947] dark:bg-[#b5d95b]"
                    >
                      {n.reading_progress > 0 && !n.is_completed
                        ? 'Continue Reading'
                        : 'Open Reader'}
                    </button>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(n.id);
                          setEditingTitle(n.title);
                        }}
                        title="Rename note"
                        className="rounded-lg p-1.5 text-[#6e776c] hover:bg-black/5 dark:hover:bg-white/10"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteNote(n.id)}
                        title="Delete note"
                        className="rounded-lg p-1.5 text-[#b91c1c] hover:bg-[#fee8e7] dark:text-[#fca5a5] dark:hover:bg-[#2a1515]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

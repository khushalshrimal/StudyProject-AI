import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Check,
  CheckCircle2,
  Edit3,
  FileCode2,
  FileText,
  Loader2,
  Plus,
  Search,
  Settings,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  api,
  formatModelDisplayName,
  PROVIDER_CATALOG,
  type SafeAIConfig,
  type SavedNoteSummary,
} from '../services/api';
import type { RouteId } from '../types/dashboard';

interface HtmlNotesGeneratorPageProps {
  aiConfig: SafeAIConfig | null;
  onNavigate: (route: RouteId) => void;
  onOpenNote: (noteId: string) => void;
  onNotesChanged: () => void;
}

export const HtmlNotesGeneratorPage: React.FC<HtmlNotesGeneratorPageProps> = ({
  aiConfig,
  onNavigate,
  onOpenNote,
  onNotesChanged,
}) => {
  const [activeTab, setActiveTab] = useState<'generate' | 'library'>('generate');

  // Generator state
  const [subject, setSubject] = useState('');
  const [chapter, setChapter] = useState('');
  const [topic, setTopic] = useState('');
  const [difficulty, setDifficulty] = useState<
    'Beginner' | 'Intermediate' | 'Exam-Oriented'
  >('Exam-Oriented');
  const [length, setLength] = useState<'Concise' | 'Detailed' | 'Comprehensive'>(
    'Detailed',
  );
  const [language, setLanguage] = useState<'Hinglish' | 'English'>('Hinglish');
  const [pastedText, setPastedText] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [generating, setGenerating] = useState(false);
  const [progress, setProgress] = useState<{
    percent: number;
    detail: string;
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // My Notes library state
  const [notes, setNotes] = useState<SavedNoteSummary[]>([]);
  const [loadingNotes, setLoadingNotes] = useState(true);
  const [searchNotes, setSearchNotes] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('All');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');

  const loadNotes = async () => {
    setLoadingNotes(true);
    try {
      const res = await api.listNotes();
      setNotes(res.notes);
    } catch {
      // ignore initial error
    } finally {
      setLoadingNotes(false);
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
    const q = searchNotes.trim().toLowerCase();
    return notes.filter((n) => {
      if (subjectFilter !== 'All' && n.subject !== subjectFilter) return false;
      if (!q) return true;
      return (
        n.title.toLowerCase().includes(q) ||
        n.subject.toLowerCase().includes(q) ||
        n.chapter.toLowerCase().includes(q)
      );
    });
  }, [notes, searchNotes, subjectFilter]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setErrorMsg('File exceeds 10 MB limit.');
      return;
    }
    setErrorMsg(null);
    setSelectedFile(file);
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!aiConfig?.configured) {
      setErrorMsg(
        'Please configure your AI provider API key in Settings before generating notes.',
      );
      return;
    }

    if (!subject.trim() && !chapter.trim() && !topic.trim() && !pastedText.trim() && !selectedFile) {
      setErrorMsg(
        'Enter a subject/chapter/topic or upload/paste study material.',
      );
      return;
    }

    setGenerating(true);
    setProgress({ percent: 8, detail: 'Preparing request...' });

    try {
      const fd = new FormData();
      fd.append('subject', subject.trim());
      fd.append('chapter', chapter.trim());
      fd.append('topic', topic.trim());
      fd.append('difficulty', difficulty);
      fd.append('length', length);
      fd.append('language', language);
      if (pastedText.trim()) fd.append('pastedText', pastedText.trim());
      if (selectedFile) fd.append('file', selectedFile);

      const result = await api.generateNotesStream(fd, (ev) => {
        setProgress({ percent: ev.percent, detail: ev.detail });
      });

      await loadNotes();
      onNotesChanged();
      onOpenNote(result.noteId);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to generate notes.',
      );
    } finally {
      setGenerating(false);
    }
  };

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

  const providerName = aiConfig?.provider
    ? PROVIDER_CATALOG.find((p) => p.id === aiConfig.provider)?.name ||
      aiConfig.provider
    : null;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {/* Header + Provider Status */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-black/8 bg-white p-5 shadow-xs dark:border-white/[0.07] dark:bg-[#151916]">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#f59e0b]/15 text-[#b45309] dark:bg-[#fbbf24]/15 dark:text-[#fcd34d]">
            <FileCode2 className="h-6 w-6" />
          </div>
          <div>
            <h1 className="font-display text-xl font-bold text-[#141714] dark:text-[#f2f5f0]">
              HTML Notes Generator
            </h1>
            <p className="text-[13px] text-[#5c655b] dark:text-[#98a296]">
              Unified Studyproject AI Notes Engine · Hinglish &amp; Exam-Ready Format
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('my-notes')}
            className="inline-flex items-center gap-2 rounded-xl border border-black/10 bg-[#fafbf8] px-3.5 py-2 text-[12.5px] font-semibold text-[#141714] transition-colors hover:bg-[#eff2ea] dark:border-white/10 dark:bg-[#1a1f1b] dark:text-[#f2f5f0]"
          >
            <BookOpen className="h-3.5 w-3.5 text-[#7ea632]" />
            <span>My Notes ({notes.length})</span>
          </button>

          {aiConfig?.configured ? (
            <button
              type="button"
              onClick={() => onNavigate('settings')}
              className="inline-flex items-center gap-2 rounded-xl border border-[#8eb839]/30 bg-[#f4f8ec] px-3 py-2 text-[12px] font-semibold text-[#3f5519] transition-colors hover:bg-[#e9f2d8] dark:border-[#a9d155]/25 dark:bg-[#1c2617] dark:text-[#bae068]"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>
                {providerName} · {formatModelDisplayName(aiConfig.model)}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate('settings')}
              className="inline-flex items-center gap-2 rounded-xl border border-[#d97706]/35 bg-[#fef3db] px-3.5 py-2 text-[12.5px] font-semibold text-[#9a5508] transition-colors hover:bg-[#fde8b8] dark:border-[#fbbf24]/30 dark:bg-[#2a2112] dark:text-[#fcd34d]"
            >
              <Settings className="h-3.5 w-3.5" />
              <span>Configure AI API Key</span>
            </button>
          )}
        </div>
      </div>

      {/* Tabs: Generate vs My Notes */}
      <div className="flex gap-2 border-b border-black/8 pb-2 dark:border-white/[0.07]">
        <button
          type="button"
          onClick={() => setActiveTab('generate')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-[13.5px] font-semibold transition-colors ${
            activeTab === 'generate'
              ? 'bg-[#edf4de] text-[#1d2814] dark:bg-[#232f1b] dark:text-[#bae068]'
              : 'text-[#5c655b] hover:bg-black/5 dark:text-[#98a296] dark:hover:bg-white/[0.04]'
          }`}
        >
          <Plus className="h-4 w-4" />
          <span>Generate New Notes</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('library')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-[13.5px] font-semibold transition-colors ${
            activeTab === 'library'
              ? 'bg-[#edf4de] text-[#1d2814] dark:bg-[#232f1b] dark:text-[#bae068]'
              : 'text-[#5c655b] hover:bg-black/5 dark:text-[#98a296] dark:hover:bg-white/[0.04]'
          }`}
        >
          <BookOpen className="h-4 w-4" />
          <span>My Notes ({notes.length})</span>
        </button>
      </div>

      {activeTab === 'generate' ? (
        <form
          onSubmit={handleGenerate}
          className="space-y-5 rounded-2xl border border-black/8 bg-white p-6 shadow-xs dark:border-white/[0.07] dark:bg-[#151916]"
        >
          {!aiConfig?.configured && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#d97706]/30 bg-[#fff9eb] p-4 dark:border-[#fbbf24]/25 dark:bg-[#241d12]">
              <div className="flex items-start gap-3">
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#b45309] dark:text-[#fcd34d]" />
                <div>
                  <div className="text-[13.5px] font-semibold text-[#141714] dark:text-[#f2f5f0]">
                    AI Provider Not Configured
                  </div>
                  <p className="mt-0.5 text-[12.5px] text-[#5c655b] dark:text-[#a1aba0]">
                    Add your Gemini, Claude, NVIDIA, or OpenAI API key in Settings to generate notes.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('settings')}
                className="rounded-xl bg-[#8eb839] px-4 py-2 text-[12.5px] font-semibold text-[#0f1608] hover:bg-[#9ec947] dark:bg-[#b5d95b]"
              >
                Open AI Settings
              </button>
            </div>
          )}

          {/* Subject, Chapter, Topic */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <label className="block text-[12.5px] font-semibold text-[#141714] dark:text-[#f2f5f0]">
                Subject Name
              </label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g., Machine Learning"
                className="mt-1.5 h-10 w-full rounded-xl border border-black/10 bg-[#fafbf8] px-3.5 text-[13.5px] focus:border-[#7ea632] focus:outline-none dark:border-white/10 dark:bg-[#101411] dark:text-[#f2f5f0]"
              />
            </div>

            <div>
              <label className="block text-[12.5px] font-semibold text-[#141714] dark:text-[#f2f5f0]">
                Chapter Name
              </label>
              <input
                type="text"
                value={chapter}
                onChange={(e) => setChapter(e.target.value)}
                placeholder="e.g., Unsupervised Learning"
                className="mt-1.5 h-10 w-full rounded-xl border border-black/10 bg-[#fafbf8] px-3.5 text-[13.5px] focus:border-[#7ea632] focus:outline-none dark:border-white/10 dark:bg-[#101411] dark:text-[#f2f5f0]"
              />
            </div>

            <div>
              <label className="block text-[12.5px] font-semibold text-[#141714] dark:text-[#f2f5f0]">
                Specific Topic <span className="font-normal text-[#7c857b]">(Optional)</span>
              </label>
              <input
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="e.g., K-Means & DBSCAN"
                className="mt-1.5 h-10 w-full rounded-xl border border-black/10 bg-[#fafbf8] px-3.5 text-[13.5px] focus:border-[#7ea632] focus:outline-none dark:border-white/10 dark:bg-[#101411] dark:text-[#f2f5f0]"
              />
            </div>
          </div>

          {/* Difficulty, Length, Language */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <label className="block text-[12.5px] font-semibold text-[#141714] dark:text-[#f2f5f0]">
                Difficulty Level
              </label>
              <select
                value={difficulty}
                onChange={(e) =>
                  setDifficulty(
                    e.target.value as 'Beginner' | 'Intermediate' | 'Exam-Oriented',
                  )
                }
                className="mt-1.5 h-10 w-full rounded-xl border border-black/10 bg-[#fafbf8] px-3 text-[13.5px] focus:border-[#7ea632] focus:outline-none dark:border-white/10 dark:bg-[#101411] dark:text-[#f2f5f0]"
              >
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Exam-Oriented">Exam-Oriented</option>
              </select>
            </div>

            <div>
              <label className="block text-[12.5px] font-semibold text-[#141714] dark:text-[#f2f5f0]">
                Notes Length
              </label>
              <select
                value={length}
                onChange={(e) =>
                  setLength(
                    e.target.value as 'Concise' | 'Detailed' | 'Comprehensive',
                  )
                }
                className="mt-1.5 h-10 w-full rounded-xl border border-black/10 bg-[#fafbf8] px-3 text-[13.5px] focus:border-[#7ea632] focus:outline-none dark:border-white/10 dark:bg-[#101411] dark:text-[#f2f5f0]"
              >
                <option value="Concise">Concise (Quick Revision)</option>
                <option value="Detailed">Detailed (Standard)</option>
                <option value="Comprehensive">Comprehensive (Long Chapter)</option>
              </select>
            </div>

            <div>
              <label className="block text-[12.5px] font-semibold text-[#141714] dark:text-[#f2f5f0]">
                Language Style
              </label>
              <select
                value={language}
                onChange={(e) =>
                  setLanguage(e.target.value as 'Hinglish' | 'English')
                }
                className="mt-1.5 h-10 w-full rounded-xl border border-black/10 bg-[#fafbf8] px-3 text-[13.5px] focus:border-[#7ea632] focus:outline-none dark:border-white/10 dark:bg-[#101411] dark:text-[#f2f5f0]"
              >
                <option value="Hinglish">Hinglish (English Def + Hinglish Samjho)</option>
                <option value="English">English</option>
              </select>
            </div>
          </div>

          {/* Document Upload & Pasted Text */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="block text-[12.5px] font-semibold text-[#141714] dark:text-[#f2f5f0]">
                Upload Study Material{' '}
                <span className="font-normal text-[#7c857b]">(PDF, DOCX, TXT)</span>
              </label>
              <div
                onClick={() => fileInputRef.current?.click()}
                className="mt-1.5 flex h-32 cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-black/15 bg-[#fafbf8] px-4 text-center transition-colors hover:border-[#8eb839] dark:border-white/15 dark:bg-[#101411]"
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.docx,.txt,.md"
                  onChange={handleFileChange}
                  className="hidden"
                />
                {selectedFile ? (
                  <div className="flex items-center gap-2 text-[13px] font-semibold text-[#476418] dark:text-[#bae068]">
                    <FileText className="h-4 w-4" />
                    <span className="max-w-[200px] truncate">{selectedFile.name}</span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedFile(null);
                      }}
                      className="rounded-md p-0.5 hover:bg-black/10"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <>
                    <Upload className="h-5 w-5 text-[#7c857b]" />
                    <p className="mt-2 text-[12.5px] font-medium text-[#3f473e] dark:text-[#cbd3c9]">
                      Click to upload PDF, DOCX, or TXT
                    </p>
                    <p className="text-[11px] text-[#7c857b]">Max 10 MB</p>
                  </>
                )}
              </div>
            </div>

            <div>
              <label className="block text-[12.5px] font-semibold text-[#141714] dark:text-[#f2f5f0]">
                Or Paste Syllabus / Notes Text
              </label>
              <textarea
                value={pastedText}
                onChange={(e) => setPastedText(e.target.value)}
                placeholder="Paste lecture notes, syllabus bullets, or textbook excerpts here..."
                className="mt-1.5 h-32 w-full resize-none rounded-xl border border-black/10 bg-[#fafbf8] p-3 text-[13px] focus:border-[#7ea632] focus:outline-none dark:border-white/10 dark:bg-[#101411] dark:text-[#f2f5f0]"
              />
            </div>
          </div>

          {errorMsg && (
            <div className="rounded-xl border border-[#dc2626]/30 bg-[#fee8e7] px-4 py-3 text-[13px] font-medium text-[#a32222] dark:border-[#f87171]/25 dark:bg-[#2a1515] dark:text-[#fca5a5]">
              {errorMsg}
            </div>
          )}

          {generating && progress && (
            <div className="space-y-2 rounded-xl border border-[#8eb839]/30 bg-[#f4f8ec] p-4 dark:border-[#a9d155]/20 dark:bg-[#171f14]">
              <div className="flex items-center justify-between text-[12.5px] font-semibold text-[#3f5519] dark:text-[#bae068]">
                <span className="flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {progress.detail}
                </span>
                <span>{progress.percent}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/10">
                <div
                  className="h-full rounded-full bg-[#8eb839] transition-all duration-300 dark:bg-[#b5d95b]"
                  style={{ width: `${progress.percent}%` }}
                />
              </div>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={generating}
              className="inline-flex items-center gap-2 rounded-xl bg-[#8eb839] px-6 py-3 text-[14px] font-semibold text-[#0f1608] shadow-sm transition-all hover:bg-[#9ec947] disabled:opacity-60 dark:bg-[#b5d95b] dark:hover:bg-[#c3e46d]"
            >
              {generating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              <span>{generating ? 'Generating Notes...' : 'Generate Notes'}</span>
            </button>
          </div>
        </form>
      ) : (
        /* My Notes Library */
        <div className="space-y-4 rounded-2xl border border-black/8 bg-white p-6 shadow-xs dark:border-white/[0.07] dark:bg-[#151916]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#7c867a]" />
              <input
                type="text"
                value={searchNotes}
                onChange={(e) => setSearchNotes(e.target.value)}
                placeholder="Search saved notes..."
                className="h-10 w-full rounded-xl border border-black/10 bg-[#fafbf8] pr-3 pl-9 text-[13px] focus:border-[#7ea632] focus:outline-none dark:border-white/10 dark:bg-[#101411] dark:text-[#f2f5f0]"
              />
            </div>

            <select
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              className="h-10 rounded-xl border border-black/10 bg-[#fafbf8] px-3 text-[13px] dark:border-white/10 dark:bg-[#101411] dark:text-[#f2f5f0]"
            >
              {subjects.map((s) => (
                <option key={s} value={s}>
                  {s === 'All' ? 'All Subjects' : s}
                </option>
              ))}
            </select>
          </div>

          {loadingNotes ? (
            <div className="flex justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-[#7ea632]" />
            </div>
          ) : filteredNotes.length === 0 ? (
            <div className="rounded-xl border border-dashed border-black/12 py-12 text-center dark:border-white/10">
              <FileCode2 className="mx-auto h-8 w-8 text-[#7c857b]" />
              <p className="mt-3 text-[14px] font-semibold text-[#141714] dark:text-[#f2f5f0]">
                No saved notes found
              </p>
              <p className="mt-1 text-[12.5px] text-[#6e776c] dark:text-[#869084]">
                Generate your first structured HTML notes to see them here.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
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
                      <span className="text-[11px] text-[#7c857b]">
                        {new Date(n.created_at).toLocaleDateString()}
                      </span>
                    </div>

                    {editingId === n.id ? (
                      <div className="mt-2.5 flex items-center gap-1.5">
                        <input
                          type="text"
                          value={editingTitle}
                          onChange={(e) => setEditingTitle(e.target.value)}
                          className="h-8 flex-1 rounded-lg border border-black/15 bg-white px-2 text-[13px] dark:border-white/15 dark:bg-[#101411]"
                        />
                        <button
                          type="button"
                          onClick={() => handleRenameSave(n.id)}
                          className="rounded-lg bg-[#8eb839] p-1.5 text-[#0f1608]"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
                      <h3
                        onClick={() => onOpenNote(n.id)}
                        className="font-display mt-2.5 cursor-pointer text-[15.5px] font-bold text-[#141714] hover:underline dark:text-[#f2f5f0]"
                      >
                        {n.title}
                      </h3>
                    )}

                    <div className="mt-1 text-[11.5px] text-[#6e776c] dark:text-[#869084]">
                      {n.provider_used} ({n.model_used}) · {n.language_pref}
                    </div>
                  </div>

                  <div className="mt-4 space-y-2.5">
                    <div className="flex items-center justify-between text-[11px] text-[#6e776c] dark:text-[#869084]">
                      <span>Reading progress</span>
                      <span>
                        {n.is_completed ? 'Completed' : `${n.reading_progress}%`}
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
                        className="rounded-lg bg-[#8eb839] px-3 py-1.5 text-[12px] font-semibold text-[#0f1608] hover:bg-[#9ec947] dark:bg-[#b5d95b]"
                      >
                        Open Reader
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
      )}
    </div>
  );
};

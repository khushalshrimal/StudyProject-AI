import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Menu,
  Minus,
  Plus,
  X,
} from 'lucide-react';
import type { ContentBlock, NotesDocument } from '../../../server/engine/schema';
import { formatModelDisplayName, type SavedNoteFull } from '../../services/api';
import { MermaidDiagram } from './MermaidDiagram';

interface NotesReaderProps {
  note: SavedNoteFull;
  onBack: () => void;
  onUpdateProgress: (patch: {
    reading_progress?: number;
    is_completed?: boolean;
    bookmarks?: string[];
  }) => void;
}

function renderHighlightedText(text: string, query: string): React.ReactNode {
  if (!query || query.trim().length < 2) return text;
  const escaped = query.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const parts = text.split(new RegExp(`(${escaped})`, 'gi'));
  return parts.map((part, i) =>
    part.toLowerCase() === query.trim().toLowerCase() ? (
      <mark key={i} className="sp-hit">
        {part}
      </mark>
    ) : (
      part
    ),
  );
}

export const NotesReader: React.FC<NotesReaderProps> = ({
  note,
  onBack,
  onUpdateProgress,
}) => {
  const doc: NotesDocument = note.document;
  const [readerDark, setReaderDark] = useState<boolean>(() =>
    document.documentElement.classList.contains('dark'),
  );
  const [fontSize, setFontSize] = useState(16);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeId, setActiveId] = useState<string>(doc.topics[0]?.id || '');
  const [collapsedIds, setCollapsedIds] = useState<Record<string, boolean>>({});
  const [bookmarks, setBookmarks] = useState<string[]>(note.bookmarks || []);
  const [isCompleted, setIsCompleted] = useState<boolean>(
    Boolean(note.is_completed),
  );
  const [progressPct, setProgressPct] = useState<number>(
    note.reading_progress || 0,
  );
  const [mobileTocOpen, setMobileTocOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [selectedText, setSelectedText] = useState<string>('');
  const [selectionCopied, setSelectionCopied] = useState(false);
  const mainRef = useRef<HTMLDivElement>(null);
  const lastSavedPctRef = useRef<number>(note.reading_progress || 0);
  const restoredScrollRef = useRef<boolean>(false);

  // Group topics by groupLabel for sidebar TOC
  const groupedToc = useMemo(() => {
    const groups: { label: string; items: { id: string; title: string }[] }[] =
      [];
    for (const t of doc.topics) {
      const last = groups[groups.length - 1];
      if (last && last.label === t.groupLabel) {
        last.items.push({ id: t.id, title: t.title });
      } else {
        groups.push({
          label: t.groupLabel,
          items: [{ id: t.id, title: t.title }],
        });
      }
    }
    return groups;
  }, [doc.topics]);

  // Ordered sections for Previous / Next navigation
  const allSections = useMemo(() => {
    const list: { id: string; title: string }[] = doc.topics.map((t) => ({
      id: t.id,
      title: t.title,
    }));
    if (doc.comparisonTables.length > 0) {
      list.push({ id: 'sp-comparisons', title: 'Comparison Tables' });
    }
    if (doc.commonMistakes.length > 0) {
      list.push({ id: 'sp-mistakes', title: 'Common Mistakes' });
    }
    list.push({ id: 'sp-examq', title: 'Exam Questions' });
    list.push({ id: 'sp-revision', title: 'One-Day Revision Sheet' });
    return list;
  }, [doc]);

  const currentSectionIndex = Math.max(
    0,
    allSections.findIndex((s) => s.id === activeId),
  );
  const prevSection =
    currentSectionIndex > 0 ? allSections[currentSectionIndex - 1] : null;
  const nextSection =
    currentSectionIndex < allSections.length - 1
      ? allSections[currentSectionIndex + 1]
      : null;

  const jumpToSection = (id: string) => {
    setCollapsedIds((prev) => ({ ...prev, [id]: false }));
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      setActiveId(id);
    }
  };

  // Restore last reading position on initial open
  useEffect(() => {
    if (restoredScrollRef.current) return;
    restoredScrollRef.current = true;
    const savedPct = note.reading_progress || 0;
    if (savedPct > 0 && savedPct < 100) {
      window.requestAnimationFrame(() => {
        const el = document.documentElement;
        const maxScroll = el.scrollHeight - el.clientHeight;
        if (maxScroll > 0) {
          window.scrollTo({
            top: Math.round((savedPct / 100) * maxScroll),
            behavior: 'smooth',
          });
        }
      });
    }
  }, [note.id, note.reading_progress]);

  // Track selected text for "Copy Selected Text"
  useEffect(() => {
    const handleSelectionChange = () => {
      const sel = window.getSelection()?.toString().trim() || '';
      setSelectedText(sel);
    };
    document.addEventListener('mouseup', handleSelectionChange);
    document.addEventListener('keyup', handleSelectionChange);
    return () => {
      document.removeEventListener('mouseup', handleSelectionChange);
      document.removeEventListener('keyup', handleSelectionChange);
    };
  }, []);

  // Scroll-spy & reading progress
  useEffect(() => {
    const handleScroll = () => {
      const el = document.documentElement;
      const denom = el.scrollHeight - el.clientHeight;
      const pct = denom > 0 ? Math.min(100, Math.round((el.scrollTop / denom) * 100)) : 0;
      setProgressPct(pct);

      if (Math.abs(pct - lastSavedPctRef.current) >= 5) {
        lastSavedPctRef.current = pct;
        onUpdateProgress({ reading_progress: pct });
      }

      const sections = document.querySelectorAll<HTMLElement>('section.sp-topic');
      let current = activeId;
      sections.forEach((sec) => {
        const rect = sec.getBoundingClientRect();
        if (rect.top <= 140) current = sec.id;
      });
      if (current !== activeId) setActiveId(current);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [activeId, onUpdateProgress]);

  const toggleCollapse = (id: string) => {
    setCollapsedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleBookmark = (id: string) => {
    const next = bookmarks.includes(id)
      ? bookmarks.filter((b) => b !== id)
      : [...bookmarks, id];
    setBookmarks(next);
    onUpdateProgress({ bookmarks: next });
  };

  const handleToggleCompleted = () => {
    const next = !isCompleted;
    setIsCompleted(next);
    onUpdateProgress({
      is_completed: next,
      reading_progress: next ? 100 : progressPct,
    });
  };

  const handleCopySection = (id: string, title: string) => {
    const sec = document.getElementById(id);
    if (!sec) return;
    navigator.clipboard.writeText(`${title}\n\n${sec.innerText}`);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const renderBlock = (block: ContentBlock, idx: number) => {
    switch (block.type) {
      case 'definition':
        return (
          <div key={idx} className="sp-card sp-definition">
            <span className="sp-label">Definition</span>
            <p>{renderHighlightedText(block.text, searchQuery)}</p>
          </div>
        );
      case 'samjho':
        return (
          <div key={idx} className="sp-samjho">
            <span className="sp-label">Samjho</span>
            <p>{renderHighlightedText(block.text, searchQuery)}</p>
          </div>
        );
      case 'paragraph':
        return <p key={idx}>{renderHighlightedText(block.text, searchQuery)}</p>;
      case 'heading':
        return block.level === 4 ? (
          <h4 key={idx}>{renderHighlightedText(block.text, searchQuery)}</h4>
        ) : (
          <h3 key={idx}>{renderHighlightedText(block.text, searchQuery)}</h3>
        );
      case 'list':
        return block.ordered ? (
          <ol key={idx} className="sp-step-list">
            {block.items.map((item, i) => (
              <li key={i}>{renderHighlightedText(item, searchQuery)}</li>
            ))}
          </ol>
        ) : (
          <ul key={idx}>
            {block.items.map((item, i) => (
              <li key={i}>{renderHighlightedText(item, searchQuery)}</li>
            ))}
          </ul>
        );
      case 'formula':
        return (
          <div key={idx} className="sp-formula">
            <span className="sp-cap">{block.caption}</span>
            <div>{block.expression}</div>
            {block.variables && block.variables.length > 0 && (
              <div className="sp-formula-vars">
                {block.variables.join(' · ')}
              </div>
            )}
          </div>
        );
      case 'table':
        return (
          <div key={idx} className="sp-table-scroll">
            <table className="sp-table">
              <thead>
                <tr>
                  {block.headers.map((h, i) => (
                    <th key={i}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {block.rows.map((row, rIdx) => (
                  <tr key={rIdx}>
                    {row.map((cell, cIdx) => (
                      <td key={cIdx}>
                        {renderHighlightedText(cell, searchQuery)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      case 'diagram':
        return (
          <MermaidDiagram
            key={idx}
            code={block.mermaid}
            caption={block.caption}
            darkMode={readerDark}
          />
        );
      case 'code':
        return (
          <div key={idx} className="sp-code-box">
            <div className="sp-code-head">
              <span>{block.caption || block.language}</span>
            </div>
            <pre className="sp-mono">
              <code>{block.code}</code>
            </pre>
            {block.output && (
              <div className="sp-code-out">
                <strong>Output:</strong> <code>{block.output}</code>
              </div>
            )}
          </div>
        );
      case 'example':
        return (
          <div key={idx} className="sp-example">
            <span className="sp-label">{block.label || 'Medium Example'}</span>
            <p>
              <strong>Problem:</strong>{' '}
              {renderHighlightedText(block.problem, searchQuery)}
            </p>
            {block.steps.length > 0 && (
              <ol className="sp-step-list">
                {block.steps.map((s, i) => (
                  <li key={i}>{renderHighlightedText(s, searchQuery)}</li>
                ))}
              </ol>
            )}
            {block.table && block.table.headers.length > 0 && (
              <div className="sp-table-scroll">
                <table className="sp-table">
                  <thead>
                    <tr>
                      {block.table.headers.map((h, i) => (
                        <th key={i}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {block.table.rows.map((r, ri) => (
                      <tr key={ri}>
                        {r.map((c, ci) => (
                          <td key={ci}>{c}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {block.result && (
              <p>
                <strong>Result:</strong>{' '}
                {renderHighlightedText(block.result, searchQuery)}
              </p>
            )}
          </div>
        );
      case 'hardnum':
        return (
          <div key={idx} className="sp-hardnum">
            <span className="sp-label">{block.label || 'Hard Numerical'}</span>
            <p>
              <strong>Problem:</strong>{' '}
              {renderHighlightedText(block.problem, searchQuery)}
            </p>
            {block.steps.length > 0 && (
              <ol className="sp-step-list">
                {block.steps.map((s, i) => (
                  <li key={i}>{renderHighlightedText(s, searchQuery)}</li>
                ))}
              </ol>
            )}
            {block.table && block.table.headers.length > 0 && (
              <div className="sp-table-scroll">
                <table className="sp-table">
                  <thead>
                    <tr>
                      {block.table.headers.map((h, i) => (
                        <th key={i}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {block.table.rows.map((r, ri) => (
                      <tr key={ri}>
                        {r.map((c, ci) => (
                          <td key={ci}>{c}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {block.takeaway && (
              <p>
                <strong>Seekh:</strong>{' '}
                {renderHighlightedText(block.takeaway, searchQuery)}
              </p>
            )}
          </div>
        );
      case 'adv_lim':
        return (
          <div key={idx} className="sp-adv-lim">
            <div className="sp-box sp-adv">
              <h4>Advantages</h4>
              <ul>
                {block.advantages.map((a, i) => (
                  <li key={i}>{renderHighlightedText(a, searchQuery)}</li>
                ))}
              </ul>
            </div>
            <div className="sp-box sp-lim">
              <h4>Limitations</h4>
              <ul>
                {block.limitations.map((l, i) => (
                  <li key={i}>{renderHighlightedText(l, searchQuery)}</li>
                ))}
              </ul>
            </div>
          </div>
        );
      case 'tip':
        return (
          <div key={idx} className="sp-tip">
            <span className="sp-label">{block.label || 'Dhyan Rakho'}</span>
            {renderHighlightedText(block.text, searchQuery)}
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <div
      className="sp-reader-root"
      data-reader-theme={readerDark ? 'dark' : 'light'}
      style={{ '--reader-font-size': `${fontSize}px` } as React.CSSProperties}
    >
      <style>{READER_STYLES}</style>

      {/* Top 4px gold reading progress bar */}
      <div className="sp-progress" style={{ width: `${progressPct}%` }} />

      {/* Mobile Topbar */}
      <div className="sp-topbar no-print">
        <button type="button" onClick={onBack} className="sp-top-btn">
          <ArrowLeft className="h-4 w-4" />
        </button>
        <span className="sp-brand">{doc.chapterTitle}</span>
        <button
          type="button"
          onClick={() => setMobileTocOpen(true)}
          className="sp-top-btn"
          aria-label="Open table of contents"
        >
          <Menu className="h-4 w-4" />
        </button>
      </div>

      {mobileTocOpen && (
        <div
          className="sp-overlay"
          onClick={() => setMobileTocOpen(false)}
        />
      )}

      <div className="sp-wrap">
        {/* Sticky Reference Blackboard Sidebar */}
        <aside className={`sp-sidebar no-print ${mobileTocOpen ? 'open' : ''}`}>
          <div className="sp-side-head">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={onBack}
                className="sp-back-pill"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>My Notes</span>
              </button>
              <button
                type="button"
                onClick={() => setMobileTocOpen(false)}
                className="sp-mobile-close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <span className="sp-tag">{doc.subject}</span>
            <h1>{doc.chapterTitle}</h1>
          </div>

          <input
            type="text"
            className="sp-search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search notes..."
          />

          <nav className="sp-nav">
            <ul>
              {groupedToc.map((group) => (
                <React.Fragment key={group.label}>
                  <li className="sp-group-label">{group.label}</li>
                  {group.items.map((item) => (
                    <li key={item.id}>
                      <a
                        href={`#${item.id}`}
                        onClick={() => setMobileTocOpen(false)}
                        className={activeId === item.id ? 'active' : ''}
                      >
                        <span>{item.title}</span>
                        {bookmarks.includes(item.id) && (
                          <Bookmark className="ml-1.5 inline h-3 w-3 fill-current" />
                        )}
                      </a>
                    </li>
                  ))}
                </React.Fragment>
              ))}

              <li className="sp-group-label">Practice &amp; Revision</li>
              {doc.comparisonTables.length > 0 && (
                <li>
                  <a href="#sp-comparisons" onClick={() => setMobileTocOpen(false)}>
                    Comparison Tables
                  </a>
                </li>
              )}
              {doc.commonMistakes.length > 0 && (
                <li>
                  <a href="#sp-mistakes" onClick={() => setMobileTocOpen(false)}>
                    Common Mistakes
                  </a>
                </li>
              )}
              <li>
                <a href="#sp-examq" onClick={() => setMobileTocOpen(false)}>
                  Exam Questions
                </a>
              </li>
              <li>
                <a href="#sp-revision" onClick={() => setMobileTocOpen(false)}>
                  Revision Sheet
                </a>
              </li>
            </ul>
          </nav>

          {/* Reader Controls */}
          <div className="sp-controls">
            <div className="sp-ctrl-row">
              <button
                type="button"
                onClick={() => setFontSize((f) => Math.max(13, f - 1))}
                className="sp-ctrl-btn"
                title="Decrease font size"
              >
                <Minus className="h-3.5 w-3.5" /> A
              </button>
              <button
                type="button"
                onClick={() => setFontSize((f) => Math.min(21, f + 1))}
                className="sp-ctrl-btn"
                title="Increase font size"
              >
                <Plus className="h-3.5 w-3.5" /> A
              </button>
            </div>

            <button
              type="button"
              onClick={() => setReaderDark((d) => !d)}
              className="sp-dark-toggle"
            >
              {readerDark ? '☀️ Light Paper Mode' : '🌙 Dark Blackboard Mode'}
            </button>

            <button
              type="button"
              onClick={handleToggleCompleted}
              className={`sp-complete-btn ${isCompleted ? 'done' : ''}`}
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>{isCompleted ? 'Completed' : 'Mark as Completed'}</span>
            </button>
          </div>
        </aside>

        {/* Main Notes Content */}
        <main className="sp-main" ref={mainRef}>
          {/* Hero Blackboard Banner */}
          <div className="sp-hero">
            <span className="sp-chalkline">&ldquo;{doc.taglineQuote}&rdquo;</span>
            <h1>{doc.chapterTitle}</h1>
            <p>{doc.overview}</p>
            <div className="sp-meta-strip">
              <span>Subject: {doc.subject}</span>
              <span>·</span>
              <span>Generated with {note.provider_used} ({formatModelDisplayName(note.model_used)})</span>
              <span>·</span>
              <span>Progress: {progressPct}%</span>
            </div>
          </div>

          {/* Learning Objectives */}
          {doc.learningObjectives.length > 0 && (
            <div className="sp-card sp-definition">
              <span className="sp-label">Learning Objectives</span>
              <ul>
                {doc.learningObjectives.map((obj, i) => (
                  <li key={i}>{obj}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Topic Sections */}
          {doc.topics.map((topic) => {
            const isCollapsed = Boolean(collapsedIds[topic.id]);
            const isBookmarked = bookmarks.includes(topic.id);
            return (
              <section
                key={topic.id}
                id={topic.id}
                className={`sp-topic ${isCollapsed ? 'collapsed' : ''}`}
              >
                <div className="sp-topic-head">
                  <h2 onClick={() => toggleCollapse(topic.id)}>
                    <span className="sp-chev">▾</span> {topic.title}
                  </h2>
                  <div className="sp-topic-actions no-print">
                    <button
                      type="button"
                      onClick={() => toggleBookmark(topic.id)}
                      title="Bookmark section"
                      className={`sp-icon-action ${isBookmarked ? 'active' : ''}`}
                    >
                      <Bookmark
                        className={`h-4 w-4 ${isBookmarked ? 'fill-current' : ''}`}
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopySection(topic.id, topic.title)}
                      title="Copy section text"
                      className="sp-icon-action"
                    >
                      <Copy className="h-4 w-4" />
                      {copiedId === topic.id && (
                        <span className="text-[11px] font-semibold">Copied</span>
                      )}
                    </button>
                  </div>
                </div>
                <div className="sp-topic-body">
                  {topic.blocks.map((block, bIdx) => renderBlock(block, bIdx))}
                </div>
              </section>
            );
          })}

          {/* Comparison Tables */}
          {doc.comparisonTables.length > 0 && (
            <section id="sp-comparisons" className="sp-topic">
              <h2>
                <span className="sp-chev">▾</span> Important Comparison Tables
              </h2>
              <div className="sp-topic-body">
                {doc.comparisonTables.map((ct, i) => (
                  <div key={i}>
                    <h3>{ct.title}</h3>
                    <div className="sp-table-scroll">
                      <table className="sp-table">
                        <thead>
                          <tr>
                            {ct.headers.map((h, hi) => (
                              <th key={hi}>{h}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {ct.rows.map((r, ri) => (
                            <tr key={ri}>
                              {r.map((c, ci) => (
                                <td key={ci}>
                                  {renderHighlightedText(c, searchQuery)}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Common Mistakes */}
          {doc.commonMistakes.length > 0 && (
            <section id="sp-mistakes" className="sp-topic">
              <h2>
                <span className="sp-chev">▾</span> Common Mistakes
              </h2>
              <div className="sp-topic-body">
                <div className="sp-tip">
                  <span className="sp-label">Dhyan Rakho</span>
                  <ul>
                    {doc.commonMistakes.map((m, i) => (
                      <li key={i}>{renderHighlightedText(m, searchQuery)}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </section>
          )}

          {/* Exam Questions */}
          <section id="sp-examq" className="sp-topic">
            <h2>
              <span className="sp-chev">▾</span> Important Exam Questions
            </h2>
            <div className="sp-topic-body">
              {doc.examQuestions.twoMark.length > 0 && (
                <>
                  <h3>2-Mark Questions</h3>
                  {doc.examQuestions.twoMark.map((qa, i) => (
                    <div key={i} className="sp-card">
                      <p>
                        <strong>Q{i + 1}:</strong>{' '}
                        {renderHighlightedText(qa.question, searchQuery)}
                      </p>
                      <p>
                        <strong>Ans:</strong>{' '}
                        {renderHighlightedText(qa.answer, searchQuery)}
                      </p>
                    </div>
                  ))}
                </>
              )}

              {doc.examQuestions.fourMark.length > 0 && (
                <>
                  <h3>4-Mark Questions</h3>
                  {doc.examQuestions.fourMark.map((qa, i) => (
                    <div key={i} className="sp-card">
                      <p>
                        <strong>Q{i + 1}:</strong>{' '}
                        {renderHighlightedText(qa.question, searchQuery)}
                      </p>
                      <p>
                        <strong>Ans:</strong>{' '}
                        {renderHighlightedText(qa.answer, searchQuery)}
                      </p>
                    </div>
                  ))}
                </>
              )}

              {doc.examQuestions.sixMark.length > 0 && (
                <>
                  <h3>6-Mark Questions</h3>
                  {doc.examQuestions.sixMark.map((qa, i) => (
                    <div key={i} className="sp-card">
                      <p>
                        <strong>Q{i + 1}:</strong>{' '}
                        {renderHighlightedText(qa.question, searchQuery)}
                      </p>
                      <p>
                        <strong>Ans:</strong>{' '}
                        {renderHighlightedText(qa.answer, searchQuery)}
                      </p>
                    </div>
                  ))}
                </>
              )}
            </div>
          </section>

          {/* One-Day Revision Sheet */}
          <section id="sp-revision" className="sp-topic">
            <h2>
              <span className="sp-chev">▾</span> One-Day Revision Sheet
            </h2>
            <div className="sp-topic-body">
              {doc.revisionSheet.coreIdeas.length > 0 && (
                <>
                  <h3>Core Ideas</h3>
                  <div className="sp-table-scroll">
                    <table className="sp-table">
                      <thead>
                        <tr>
                          <th>Topic</th>
                          <th>Core Idea</th>
                        </tr>
                      </thead>
                      <tbody>
                        {doc.revisionSheet.coreIdeas.map((ci, i) => (
                          <tr key={i}>
                            <td>{ci.topic}</td>
                            <td>{ci.idea}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}

              {doc.revisionSheet.keyFormulas.length > 0 && (
                <div className="sp-formula">
                  <span className="sp-cap">All Key Formulas</span>
                  {doc.revisionSheet.keyFormulas.map((f, i) => (
                    <div key={i}>{f}</div>
                  ))}
                </div>
              )}

              {doc.revisionSheet.keyTakeaways.length > 0 && (
                <div className="sp-card sp-definition">
                  <span className="sp-label">Key Takeaways</span>
                  <ul>
                    {doc.revisionSheet.keyTakeaways.map((kt, i) => (
                      <li key={i}>{kt}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </section>

          {/* Previous / Next Section Navigation */}
          <div className="sp-prev-next">
            {prevSection ? (
              <button
                type="button"
                onClick={() => jumpToSection(prevSection.id)}
                className="sp-nav-card"
              >
                <span className="sp-nav-dir">
                  <ChevronLeft className="h-3.5 w-3.5" /> Previous Section
                </span>
                <span className="sp-nav-title">{prevSection.title}</span>
              </button>
            ) : (
              <div />
            )}
            {nextSection && (
              <button
                type="button"
                onClick={() => jumpToSection(nextSection.id)}
                className="sp-nav-card sp-nav-next"
              >
                <span className="sp-nav-dir">
                  Next Section <ChevronRight className="h-3.5 w-3.5" />
                </span>
                <span className="sp-nav-title">{nextSection.title}</span>
              </button>
            )}
          </div>

          <footer className="sp-notesfoot">
            Studyproject AI · Interactive Study Notebook · Progress automatically saved
          </footer>
        </main>
      </div>

      {/* Floating Copy Selected Text Pill */}
      {selectedText.length > 0 && (
        <button
          type="button"
          onClick={() => {
            navigator.clipboard.writeText(selectedText);
            setSelectionCopied(true);
            setTimeout(() => setSelectionCopied(false), 1600);
          }}
          className="sp-copy-sel-btn"
        >
          <Copy className="h-3.5 w-3.5" />
          <span>{selectionCopied ? 'Copied!' : 'Copy Selected Text'}</span>
        </button>
      )}
    </div>
  );
};

const READER_STYLES = `
.sp-reader-root {
  --paper:#faf6ee;
  --paper-2:#f2ecdd;
  --ink:#22271f;
  --ink-soft:#4a5044;
  --board:#1b3a2b;
  --board-2:#234a37;
  --chalk:#f3efe0;
  --gold:#c98a2c;
  --gold-soft:#f4e3c2;
  --blue:#2f6690;
  --blue-soft:#e7f0f6;
  --line:#dcd3ba;
  --card:#ffffff;
  --danger:#a3402f;
  --good:#2c7a4b;
  --radius:10px;
  --serif: Georgia, Cambria, "Times New Roman", serif;
  --sans: "Segoe UI", system-ui, -apple-system, Roboto, Helvetica, Arial, sans-serif;
  --mono: Consolas, "SF Mono", Menlo, monospace;

  font-family: var(--sans);
  background: var(--paper);
  color: var(--ink);
  line-height: 1.65;
  font-size: var(--reader-font-size, 16px);
  min-height: 100vh;
}
.sp-reader-root[data-reader-theme="dark"] {
  --paper:#12180f;
  --paper-2:#182015;
  --ink:#eee9d8;
  --ink-soft:#c4c0ac;
  --board:#0e1f16;
  --board-2:#15281d;
  --chalk:#f3efe0;
  --gold:#e0a94b;
  --gold-soft:#2b2416;
  --blue:#7db3d6;
  --blue-soft:#122431;
  --line:#33402c;
  --card:#182018;
  --danger:#e28d7a;
  --good:#79c79a;
}
.sp-reader-root h1,.sp-reader-root h2,.sp-reader-root h3,.sp-reader-root h4 {
  font-family: var(--serif); color: var(--ink); line-height: 1.25;
}
.sp-reader-root h2 { font-size: 1.6rem; margin-top: 0; }
.sp-reader-root h3 { font-size: 1.2rem; color: var(--board-2); margin: 1.2rem 0 .5rem; }
.sp-reader-root[data-reader-theme="dark"] h3 { color: var(--gold); }
.sp-reader-root p { max-width: 74ch; margin: .6rem 0; }
.sp-mono, .sp-reader-root code { font-family: var(--mono); }

.sp-progress {
  position: fixed; top: 0; left: 0; height: 4px; background: var(--gold);
  z-index: 999; transition: width .1s linear;
}

.sp-topbar {
  display: none; position: sticky; top: 0; z-index: 60;
  background: var(--board); color: var(--chalk);
  padding: .7rem 1rem; align-items: center; justify-content: space-between; gap: .75rem;
}
.sp-topbar .sp-brand { font-family: var(--serif); font-size: 1rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sp-top-btn { background: none; border: 1px solid rgba(243,239,224,.4); color: var(--chalk); border-radius: 6px; padding: .35rem .55rem; cursor: pointer; }

.sp-wrap { display: flex; min-height: 100vh; }
.sp-sidebar {
  width: 280px; flex-shrink: 0;
  background: var(--board); color: var(--chalk);
  position: sticky; top: 0; align-self: flex-start; height: 100vh;
  overflow-y: auto; padding: 1.1rem 0 1.5rem;
  border-right: 4px solid var(--gold);
  display: flex; flex-direction: column;
}
.sp-side-head { padding: 0 1.1rem 1rem; border-bottom: 1px solid rgba(243,239,224,.2); margin-bottom: .6rem; }
.sp-back-pill {
  display: inline-flex; align-items: center; gap: .35rem;
  background: rgba(255,255,255,.08); color: var(--chalk); border: 1px solid rgba(243,239,224,.25);
  border-radius: 999px; padding: .25rem .65rem; font-size: .75rem; cursor: pointer; margin-bottom: .6rem;
}
.sp-back-pill:hover { background: rgba(255,255,255,.15); }
.sp-mobile-close { display: none; background: none; border: none; color: var(--chalk); cursor: pointer; }
.sp-side-head .sp-tag { display: block; color: var(--gold); font-size: .75rem; letter-spacing: .03em; margin-bottom: .2rem; }
.sp-side-head h1 { color: var(--chalk); font-size: 1.12rem; margin: 0; }
.sp-search {
  width: calc(100% - 2.2rem); margin: 0 1.1rem .8rem; padding: .5rem .7rem;
  border-radius: 8px; border: 1px solid rgba(243,239,224,.3);
  background: rgba(255,255,255,.06); color: var(--chalk); font-size: .88rem;
}
.sp-search::placeholder { color: #bcd0c4; }
.sp-nav { flex: 1; overflow-y: auto; }
.sp-nav ul { list-style: none; margin: 0; padding: 0; }
.sp-nav li a {
  display: block; padding: .42rem 1.1rem; color: #d9ead9; text-decoration: none;
  font-size: .86rem; border-left: 3px solid transparent;
}
.sp-nav li a:hover { background: rgba(255,255,255,.06); color: #fff; }
.sp-nav li a.active { border-left-color: var(--gold); background: rgba(255,255,255,.09); color: #fff; font-weight: 600; }
.sp-nav li.sp-group-label { padding: .85rem 1.1rem .25rem; font-size: .7rem; text-transform: uppercase; letter-spacing: .06em; color: var(--gold); opacity: .9; }

.sp-controls { padding: .8rem 1.1rem 0; border-top: 1px solid rgba(243,239,224,.18); display: flex; flex-direction: column; gap: .5rem; }
.sp-ctrl-row { display: grid; grid-template-columns: repeat(2, 1fr); gap: .4rem; }
.sp-ctrl-btn {
  display: inline-flex; align-items: center; justify-content: center; gap: .25rem;
  padding: .38rem; border-radius: 7px; border: 1px solid rgba(243,239,224,.3);
  background: rgba(255,255,255,.05); color: var(--chalk); font-size: .78rem; cursor: pointer;
}
.sp-dark-toggle, .sp-complete-btn {
  display: inline-flex; align-items: center; justify-content: center; gap: .4rem;
  padding: .48rem .7rem; width: 100%; border-radius: 8px;
  border: 1px solid rgba(243,239,224,.35); background: transparent; color: var(--chalk);
  cursor: pointer; font-size: .82rem;
}
.sp-complete-btn.done { background: var(--good); border-color: var(--good); color: #fff; font-weight: 600; }

.sp-main { flex: 1; min-width: 0; padding: 2.2rem 3rem 5rem; max-width: 920px; }
.sp-hero {
  background: linear-gradient(135deg, var(--board), var(--board-2));
  color: var(--chalk); border-radius: 14px; padding: 2.2rem 2rem; margin-bottom: 2.2rem;
  border: 1px solid var(--gold);
}
.sp-hero h1 { color: #fff; font-size: 1.9rem; margin: .25rem 0 .5rem; }
.sp-hero p { color: #d9ead9; max-width: 62ch; }
.sp-hero .sp-chalkline { color: var(--gold); font-family: var(--serif); font-style: italic; font-size: .98rem; }
.sp-meta-strip { margin-top: .9rem; display: flex; flex-wrap: wrap; gap: .5rem; font-size: .78rem; color: #bcd0c4; }

.sp-topic { margin-bottom: 2.8rem; padding-top: .4rem; scroll-margin-top: 16px; }
.sp-topic-head { display: flex; align-items: flex-end; justify-content: space-between; border-bottom: 3px solid var(--gold); padding-bottom: .45rem; margin-bottom: 1rem; gap: .75rem; }
.sp-topic-head h2 { margin: 0; cursor: pointer; display: flex; align-items: center; gap: .5rem; }
.sp-chev { font-size: 1rem; color: var(--gold); transition: transform .2s; }
.sp-topic.collapsed .sp-chev { transform: rotate(-90deg); }
.sp-topic.collapsed .sp-topic-body { display: none; }
.sp-topic-actions { display: flex; gap: .35rem; }
.sp-icon-action { display: inline-flex; align-items: center; gap: .25rem; background: none; border: 1px solid var(--line); color: var(--ink-soft); border-radius: 6px; padding: .3rem .45rem; cursor: pointer; }
.sp-icon-action.active { color: var(--gold); border-color: var(--gold); }

.sp-card { background: var(--card); border: 1px solid var(--line); border-radius: var(--radius); padding: 1rem 1.2rem; margin: 1rem 0; }
.sp-definition { border-left: 4px solid var(--board-2); }
.sp-reader-root[data-reader-theme="dark"] .sp-definition { border-left-color: var(--gold); }
.sp-label { font-weight: 700; font-size: .76rem; text-transform: uppercase; letter-spacing: .05em; display: block; margin-bottom: .25rem; }
.sp-definition .sp-label { color: var(--board-2); }
.sp-reader-root[data-reader-theme="dark"] .sp-definition .sp-label { color: var(--gold); }
.sp-samjho { background: var(--blue-soft); border: 1px dashed var(--blue); border-radius: var(--radius); padding: 1rem 1.2rem; margin: .6rem 0 1rem; }
.sp-samjho .sp-label { color: var(--blue); }

.sp-formula {
  background: var(--gold-soft); border: 1px solid var(--gold); border-radius: var(--radius);
  padding: 1rem 1.3rem; margin: 1rem 0; font-family: var(--mono); font-size: 1.02rem; text-align: center; overflow-x: auto;
}
.sp-formula .sp-cap { display: block; font-family: var(--sans); font-size: .72rem; text-transform: uppercase; letter-spacing: .05em; color: var(--gold); margin-bottom: .4rem; text-align: left; }
.sp-formula-vars { font-family: var(--sans); font-size: .82rem; color: var(--ink-soft); margin-top: .45rem; }

.sp-example { background: var(--paper-2); border: 1px solid var(--line); border-radius: var(--radius); padding: 1rem 1.2rem; margin: 1rem 0; }
.sp-example .sp-label { color: var(--ink-soft); }
.sp-hardnum { border: 2px solid var(--danger); border-radius: var(--radius); padding: 1.1rem 1.2rem; margin: 1.1rem 0; background: var(--card); }
.sp-hardnum .sp-label { color: var(--danger); }
.sp-tip { background: var(--paper-2); border-left: 4px solid var(--good); border-radius: 8px; padding: .75rem 1rem; margin: 1rem 0; font-size: .95rem; }
.sp-tip .sp-label { color: var(--good); }

.sp-table-scroll { overflow-x: auto; margin: 1rem 0; }
.sp-table { width: 100%; border-collapse: collapse; font-size: .92rem; }
.sp-table th, .sp-table td { border: 1px solid var(--line); padding: .5rem .65rem; text-align: left; vertical-align: top; }
.sp-table th { background: var(--board); color: var(--chalk); font-family: var(--serif); }
.sp-table tr:nth-child(even) td { background: var(--paper-2); }

.sp-adv-lim { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; margin: 1rem 0; }
.sp-adv-lim .sp-box { border-radius: var(--radius); padding: .9rem 1rem; border: 1px solid var(--line); background: var(--card); }
.sp-adv-lim .sp-adv { border-left: 4px solid var(--good); }
.sp-adv-lim .sp-lim { border-left: 4px solid var(--danger); }
.sp-adv-lim h4 { margin: .1rem 0 .5rem; font-size: .88rem; text-transform: uppercase; letter-spacing: .03em; }

.sp-diagram-wrap { background: var(--card); border: 1px solid var(--line); border-radius: var(--radius); padding: 1rem; margin: 1.2rem 0; overflow-x: auto; }
.sp-mermaid-svg { display: flex; justify-content: center; }
.sp-mermaid-svg svg { max-width: 100%; height: auto; }
.sp-diagram-fallback { font-family: var(--mono); font-size: .85rem; background: var(--paper-2); padding: .75rem; border-radius: 6px; overflow-x: auto; }
.sp-diagram-cap { text-align: center; font-size: .85rem; color: var(--ink-soft); margin-top: .45rem; font-style: italic; }

.sp-code-box { border: 1px solid var(--line); border-radius: var(--radius); overflow: hidden; margin: 1rem 0; background: var(--card); }
.sp-code-head { background: var(--board); color: var(--chalk); font-size: .78rem; padding: .35rem .8rem; font-family: var(--mono); }
.sp-code-box pre { margin: 0; padding: .9rem 1rem; overflow-x: auto; font-size: .88rem; }
.sp-code-out { background: var(--paper-2); border-top: 1px solid var(--line); padding: .5rem .9rem; font-size: .85rem; }

.sp-reader-root ul, .sp-reader-root ol { padding-left: 1.35rem; margin: .5rem 0; }
.sp-reader-root li { margin-bottom: .35rem; }
.sp-hit { background: var(--gold-soft); outline: 1px solid var(--gold); border-radius: 3px; padding: 0 2px; }
.sp-notesfoot { margin-top: 3rem; padding-top: 1.5rem; border-top: 1px solid var(--line); color: var(--ink-soft); font-size: .85rem; }

.sp-overlay { position: fixed; inset: 0; background: rgba(0,0,0,.45); z-index: 55; }

.sp-prev-next {
  display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; margin-top: 2.5rem; padding-top: 1.5rem; border-top: 1px solid var(--line);
}
.sp-nav-card {
  display: flex; flex-direction: column; gap: .25rem; text-align: left;
  background: var(--card); border: 1px solid var(--line); border-radius: var(--radius);
  padding: .85rem 1rem; cursor: pointer; transition: border-color .15s, transform .15s;
}
.sp-nav-card:hover { border-color: var(--gold); transform: translateY(-1px); }
.sp-nav-next { text-align: right; align-items: flex-end; }
.sp-nav-dir { display: inline-flex; align-items: center; gap: .2rem; font-size: .72rem; text-transform: uppercase; letter-spacing: .05em; color: var(--gold); font-weight: 700; }
.sp-nav-title { font-family: var(--serif); font-size: .95rem; color: var(--ink); font-weight: 600; }

.sp-copy-sel-btn {
  position: fixed; bottom: 1.4rem; right: 1.4rem; z-index: 80;
  display: inline-flex; align-items: center; gap: .4rem;
  background: var(--board); color: var(--chalk); border: 1px solid var(--gold);
  border-radius: 999px; padding: .5rem .95rem; font-size: .82rem; font-weight: 600;
  box-shadow: 0 8px 24px rgba(0,0,0,.22); cursor: pointer;
}

@media (max-width: 920px) {
  .sp-topbar { display: flex; }
  .sp-wrap { flex-direction: column; }
  .sp-sidebar {
    position: fixed; left: 0; top: 0; height: 100vh; z-index: 65;
    transform: translateX(-100%); transition: transform .25s ease; width: 82%; max-width: 320px;
  }
  .sp-sidebar.open { transform: translateX(0); }
  .sp-mobile-close { display: inline-flex; }
  .sp-main { padding: 1.4rem 1.1rem 4rem; max-width: 100%; }
  .sp-adv-lim, .sp-prev-next { grid-template-columns: 1fr; }
}
`;

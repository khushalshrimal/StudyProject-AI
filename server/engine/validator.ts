import type { ContentBlock, NotesDocument, TopicSection } from './schema.ts';

export interface ValidationResult {
  valid: boolean;
  document: NotesDocument | null;
  issues: string[];
}

const VALID_MERMAID_PREFIXES = [
  'flowchart',
  'graph',
  'sequenceDiagram',
  'classDiagram',
  'stateDiagram',
  'erDiagram',
  'mindmap',
];

export function extractJsonString(raw: string): string {
  const trimmed = raw.trim();
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch?.[1]) {
    return fenceMatch[1].trim();
  }
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}

function sanitizeMermaid(code: string): string {
  const cleaned = code.trim();
  const firstWord = cleaned.split(/\s+/)[0] || '';
  if (!VALID_MERMAID_PREFIXES.some((p) => firstWord.startsWith(p))) {
    return `flowchart TD\n  A["Concept Overview"] --> B["Core Mechanism"]`;
  }
  return cleaned;
}

function normalizeBlock(block: unknown): ContentBlock | null {
  if (!block || typeof block !== 'object') return null;
  const b = block as Record<string, unknown>;
  if (typeof b.type !== 'string') return null;

  switch (b.type) {
    case 'definition':
    case 'samjho':
    case 'paragraph':
      if (typeof b.text !== 'string' || !b.text.trim()) return null;
      return { type: b.type, text: b.text.trim() };
    case 'heading':
      if (typeof b.text !== 'string' || !b.text.trim()) return null;
      return {
        type: 'heading',
        level: b.level === 4 ? 4 : 3,
        text: b.text.trim(),
      };
    case 'list':
      if (!Array.isArray(b.items) || b.items.length === 0) return null;
      return {
        type: 'list',
        ordered: Boolean(b.ordered),
        items: b.items.map(String).filter(Boolean),
      };
    case 'formula':
      if (typeof b.expression !== 'string' || !b.expression.trim()) return null;
      return {
        type: 'formula',
        caption: typeof b.caption === 'string' ? b.caption : 'Formula',
        expression: b.expression.trim(),
        variables: Array.isArray(b.variables) ? b.variables.map(String) : undefined,
      };
    case 'table':
      if (!Array.isArray(b.headers) || !Array.isArray(b.rows)) return null;
      return {
        type: 'table',
        headers: b.headers.map(String),
        rows: b.rows.map((r) => (Array.isArray(r) ? r.map(String) : [])),
      };
    case 'diagram':
      if (typeof b.mermaid !== 'string' || !b.mermaid.trim()) return null;
      return {
        type: 'diagram',
        caption: typeof b.caption === 'string' ? b.caption : 'Concept Diagram',
        mermaid: sanitizeMermaid(b.mermaid),
      };
    case 'code':
      if (typeof b.code !== 'string' || !b.code.trim()) return null;
      return {
        type: 'code',
        language: typeof b.language === 'string' ? b.language : 'text',
        caption: typeof b.caption === 'string' ? b.caption : undefined,
        code: b.code,
        output: typeof b.output === 'string' ? b.output : undefined,
      };
    case 'example':
      if (typeof b.problem !== 'string') return null;
      return {
        type: 'example',
        label: typeof b.label === 'string' ? b.label : 'Medium Example',
        problem: b.problem,
        steps: Array.isArray(b.steps) ? b.steps.map(String) : [],
        table:
          b.table && typeof b.table === 'object'
            ? {
                headers: Array.isArray((b.table as { headers?: unknown }).headers)
                  ? ((b.table as { headers: unknown[] }).headers).map(String)
                  : [],
                rows: Array.isArray((b.table as { rows?: unknown }).rows)
                  ? ((b.table as { rows: unknown[][] }).rows).map((r) =>
                      Array.isArray(r) ? r.map(String) : [],
                    )
                  : [],
              }
            : undefined,
        result: typeof b.result === 'string' ? b.result : '',
      };
    case 'hardnum':
      if (typeof b.problem !== 'string') return null;
      return {
        type: 'hardnum',
        label: typeof b.label === 'string' ? b.label : 'Hard Numerical',
        problem: b.problem,
        steps: Array.isArray(b.steps) ? b.steps.map(String) : [],
        table:
          b.table && typeof b.table === 'object'
            ? {
                headers: Array.isArray((b.table as { headers?: unknown }).headers)
                  ? ((b.table as { headers: unknown[] }).headers).map(String)
                  : [],
                rows: Array.isArray((b.table as { rows?: unknown }).rows)
                  ? ((b.table as { rows: unknown[][] }).rows).map((r) =>
                      Array.isArray(r) ? r.map(String) : [],
                    )
                  : [],
              }
            : undefined,
        takeaway: typeof b.takeaway === 'string' ? b.takeaway : '',
      };
    case 'adv_lim':
      return {
        type: 'adv_lim',
        advantages: Array.isArray(b.advantages) ? b.advantages.map(String) : [],
        limitations: Array.isArray(b.limitations) ? b.limitations.map(String) : [],
      };
    case 'tip':
      if (typeof b.text !== 'string' || !b.text.trim()) return null;
      return {
        type: 'tip',
        label: typeof b.label === 'string' ? b.label : 'Dhyan Rakho',
        text: b.text.trim(),
      };
    default:
      return null;
  }
}

export function validateNotesJson(rawText: string): ValidationResult {
  const issues: string[] = [];
  let parsed: Record<string, unknown>;

  try {
    const jsonStr = extractJsonString(rawText);
    parsed = JSON.parse(jsonStr) as Record<string, unknown>;
  } catch (err) {
    return {
      valid: false,
      document: null,
      issues: [
        `Malformed JSON returned by AI provider: ${
          err instanceof Error ? err.message : 'Parse error'
        }`,
      ],
    };
  }

  if (typeof parsed.chapterTitle !== 'string' || !parsed.chapterTitle.trim()) {
    issues.push('Missing chapterTitle');
  }
  if (typeof parsed.subject !== 'string' || !parsed.subject.trim()) {
    issues.push('Missing subject');
  }
  if (!Array.isArray(parsed.topics) || parsed.topics.length === 0) {
    issues.push('Missing or empty topics array');
  }

  const normalizedTopics: TopicSection[] = [];
  if (Array.isArray(parsed.topics)) {
    parsed.topics.forEach((t, idx) => {
      if (!t || typeof t !== 'object') return;
      const topicObj = t as Record<string, unknown>;
      const rawBlocks = Array.isArray(topicObj.blocks) ? topicObj.blocks : [];
      const blocks = rawBlocks
        .map(normalizeBlock)
        .filter((b): b is ContentBlock => b !== null);

      if (blocks.length === 0) {
        issues.push(`Topic "${String(topicObj.title || idx + 1)}" has no valid content blocks`);
      }

      normalizedTopics.push({
        id:
          typeof topicObj.id === 'string' && topicObj.id.trim()
            ? topicObj.id.trim().toLowerCase().replace(/[^a-z0-9-]/g, '-')
            : `topic-${idx + 1}`,
        groupLabel:
          typeof topicObj.groupLabel === 'string' && topicObj.groupLabel.trim()
            ? topicObj.groupLabel.trim()
            : 'Core Concepts',
        title:
          typeof topicObj.title === 'string' && topicObj.title.trim()
            ? topicObj.title.trim()
            : `Topic ${idx + 1}`,
        blocks,
      });
    });
  }

  const examRaw = (parsed.examQuestions ?? {}) as Record<string, unknown>;
  const mapQAs = (arr: unknown) =>
    Array.isArray(arr)
      ? arr
          .filter((x) => x && typeof x === 'object')
          .map((x) => ({
            question: String((x as { question?: unknown }).question ?? ''),
            answer: String((x as { answer?: unknown }).answer ?? ''),
          }))
          .filter((qa) => qa.question.trim() && qa.answer.trim())
      : [];

  const twoMark = mapQAs(examRaw.twoMark);
  const fourMark = mapQAs(examRaw.fourMark);
  const sixMark = mapQAs(examRaw.sixMark);

  if (twoMark.length === 0 && fourMark.length === 0 && sixMark.length === 0) {
    issues.push('Missing examQuestions (2-mark, 4-mark, 6-mark)');
  }

  const revRaw = (parsed.revisionSheet ?? {}) as Record<string, unknown>;

  const doc: NotesDocument = {
    schemaVersion: '1.0',
    chapterTitle: String(parsed.chapterTitle || 'Study Notes'),
    subject: String(parsed.subject || 'General'),
    taglineQuote: String(
      parsed.taglineQuote ||
        'Beta, concepts ko samjho, ratta maarne ki zaroorat nahi padegi...',
    ),
    overview: String(parsed.overview || ''),
    learningObjectives: Array.isArray(parsed.learningObjectives)
      ? parsed.learningObjectives.map(String)
      : [],
    topics: normalizedTopics,
    comparisonTables: Array.isArray(parsed.comparisonTables)
      ? parsed.comparisonTables.map((ct) => {
          const c = ct as Record<string, unknown>;
          return {
            title: String(c.title || 'Comparison'),
            headers: Array.isArray(c.headers) ? c.headers.map(String) : [],
            rows: Array.isArray(c.rows)
              ? c.rows.map((r) => (Array.isArray(r) ? r.map(String) : []))
              : [],
          };
        })
      : [],
    commonMistakes: Array.isArray(parsed.commonMistakes)
      ? parsed.commonMistakes.map(String)
      : [],
    examQuestions: { twoMark, fourMark, sixMark },
    revisionSheet: {
      coreIdeas: Array.isArray(revRaw.coreIdeas)
        ? revRaw.coreIdeas.map((ci) => ({
            topic: String((ci as { topic?: unknown }).topic ?? ''),
            idea: String((ci as { idea?: unknown }).idea ?? ''),
          }))
        : [],
      keyFormulas: Array.isArray(revRaw.keyFormulas)
        ? revRaw.keyFormulas.map(String)
        : [],
      quickSteps: Array.isArray(revRaw.quickSteps)
        ? revRaw.quickSteps.map((qs) => ({
            topic: String((qs as { topic?: unknown }).topic ?? ''),
            steps: String((qs as { steps?: unknown }).steps ?? ''),
          }))
        : [],
      keyTakeaways: Array.isArray(revRaw.keyTakeaways)
        ? revRaw.keyTakeaways.map(String)
        : [],
    },
  };

  return {
    valid: issues.length === 0,
    document: doc,
    issues,
  };
}

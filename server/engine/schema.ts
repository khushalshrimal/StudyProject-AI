export type ContentBlock =
  | { type: 'definition'; text: string }
  | { type: 'samjho'; text: string }
  | { type: 'paragraph'; text: string }
  | { type: 'heading'; level: 3 | 4; text: string }
  | { type: 'list'; ordered: boolean; items: string[] }
  | { type: 'formula'; caption: string; expression: string; variables?: string[] }
  | { type: 'table'; headers: string[]; rows: string[][] }
  | { type: 'diagram'; caption: string; mermaid: string }
  | { type: 'code'; language: string; caption?: string; code: string; output?: string }
  | {
      type: 'example';
      label: string;
      problem: string;
      steps: string[];
      table?: { headers: string[]; rows: string[][] };
      result: string;
    }
  | {
      type: 'hardnum';
      label: string;
      problem: string;
      steps: string[];
      table?: { headers: string[]; rows: string[][] };
      takeaway: string;
    }
  | { type: 'adv_lim'; advantages: string[]; limitations: string[] }
  | { type: 'tip'; label: string; text: string };

export interface TopicSection {
  id: string;
  groupLabel: string;
  title: string;
  blocks: ContentBlock[];
}

export interface ExamQA {
  question: string;
  answer: string;
}

export interface NotesDocument {
  schemaVersion: '1.0';
  chapterTitle: string;
  subject: string;
  taglineQuote: string;
  overview: string;
  learningObjectives: string[];
  topics: TopicSection[];
  comparisonTables: {
    title: string;
    headers: string[];
    rows: string[][];
  }[];
  commonMistakes: string[];
  examQuestions: {
    twoMark: ExamQA[];
    fourMark: ExamQA[];
    sixMark: ExamQA[];
  };
  revisionSheet: {
    coreIdeas: { topic: string; idea: string }[];
    keyFormulas: string[];
    quickSteps: { topic: string; steps: string }[];
    keyTakeaways: string[];
  };
}

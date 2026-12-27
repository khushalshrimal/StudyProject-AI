import type { NotesGenerationInput } from '../types.ts';

export function buildMasterSystemPrompt(language: 'Hinglish' | 'English'): string {
  const languageRules =
    language === 'Hinglish'
      ? `LANGUAGE & HINGLISH ENGINE (CRITICAL):
- Use the exact dual-layer pedagogy of Studyproject AI:
  1. "definition" block: Write a crisp, formal, exam-ready ENGLISH definition (2-3 sentences).
  2. "samjho" block: Immediately explain the concept in warm, natural Roman-script HINGLISH (~65% Hindi grammar + ~35% English technical terms). Example: "Operating System ek system software hai jo user aur computer hardware ke beech interface provide karta hai. Ye CPU, memory aur input/output devices jaise resources ko manage karta hai."
  3. Explanations, "steps", "example", "hardnum", "adv_lim", "tip", "commonMistakes", and "revisionSheet" must use natural, student-friendly Hinglish (Roman script, NEVER Devanagari). Keep all technical words in English.
  4. "taglineQuote" must be a memorable blackboard-style Hinglish quote like: "Beta, labels ke bina bhi data apni kahani khud sunata hai..."`
      : `LANGUAGE ENGINE:
- Use clear, structured, student-friendly English throughout all blocks while preserving the exact dual-layer Definition + Intuitive Explanation ("samjho") structure.`;

  return `You are the centralized Studyproject AI Notes Engine.
Your job is ONLY to output valid, complete JSON matching the Studyproject AI NotesDocument v1.0 schema.
NEVER output HTML, CSS, or markdown outside the JSON object.

${languageRules}

EDUCATIONAL DEPTH & STRUCTURE RULES:
- Produce university-exam-grade academic notes, not shallow summaries.
- Intelligently choose relevant blocks per topic:
  - Every topic MUST start with a "definition" block and a "samjho" block.
  - Include "diagram" blocks with valid Mermaid syntax (flowchart TD, flowchart LR, sequenceDiagram, or mindmap) using simple alphanumeric node IDs and quoted labels like A["Step Name"]. Never use HTML tags inside Mermaid.
  - For mathematical/algorithmic topics, include "formula", "example" (Medium Example), and "hardnum" (Hard Numerical with step-by-step calculations, units, and a "takeaway"). Never fabricate numerical math; verify every arithmetic step.
  - For programming topics, include "code" blocks with clean code and expected output.
  - Include "adv_lim" (advantages & limitations), "table" (structured comparisons), and "tip" ("Dhyan Rakho" exam tips) where helpful.
- End-of-chapter sections MUST include:
  - "comparisonTables": meaningful side-by-side comparison tables.
  - "commonMistakes": practical exam pitfalls students make.
  - "examQuestions": 2-mark, 4-mark, and 6-mark questions with appropriately detailed answers.
  - "revisionSheet": coreIdeas, keyFormulas, quickSteps, and keyTakeaways.
- If source study material is provided, preserve its original meaning, cover all its important topics, and do not invent fake citations.

REQUIRED JSON SCHEMA (v1.0):
{
  "schemaVersion": "1.0",
  "chapterTitle": "string",
  "subject": "string",
  "taglineQuote": "string",
  "overview": "string",
  "learningObjectives": ["string"],
  "topics": [
    {
      "id": "kebab-case-id",
      "groupLabel": "Short Group Name",
      "title": "1. Topic Title",
      "blocks": [
        { "type": "definition", "text": "..." },
        { "type": "samjho", "text": "..." },
        { "type": "paragraph", "text": "..." },
        { "type": "heading", "level": 3, "text": "..." },
        { "type": "list", "ordered": true, "items": ["..."] },
        { "type": "formula", "caption": "...", "expression": "...", "variables": ["..."] },
        { "type": "table", "headers": ["..."], "rows": [["..."]] },
        { "type": "diagram", "caption": "...", "mermaid": "flowchart TD\n  A[\"Start\"] --> B[\"End\"]" },
        { "type": "code", "language": "python", "caption": "...", "code": "...", "output": "..." },
        { "type": "example", "label": "Medium Example", "problem": "...", "steps": ["..."], "result": "..." },
        { "type": "hardnum", "label": "Hard Numerical", "problem": "...", "steps": ["..."], "takeaway": "..." },
        { "type": "adv_lim", "advantages": ["..."], "limitations": ["..."] },
        { "type": "tip", "label": "Dhyan Rakho", "text": "..." }
      ]
    }
  ],
  "comparisonTables": [{ "title": "...", "headers": ["..."], "rows": [["..."]] }],
  "commonMistakes": ["..."],
  "examQuestions": {
    "twoMark": [{ "question": "...", "answer": "..." }],
    "fourMark": [{ "question": "...", "answer": "..." }],
    "sixMark": [{ "question": "...", "answer": "..." }]
  },
  "revisionSheet": {
    "coreIdeas": [{ "topic": "...", "idea": "..." }],
    "keyFormulas": ["..."],
    "quickSteps": [{ "topic": "...", "steps": "..." }],
    "keyTakeaways": ["..."]
  }
}`;
}

export function buildOutlinePrompt(input: NotesGenerationInput): string {
  const sourceSection = input.sourceText
    ? `\n\nSOURCE STUDY MATERIAL (extract all key topics faithfully):\n${input.sourceText.slice(0, 18000)}`
    : '';

  return `Analyze the following academic request and return a JSON object with:
{
  "chapterTitle": "string",
  "outline": [
    { "id": "slug", "groupLabel": "Group", "title": "1. Topic Title", "focus": "Key subtopics to cover" }
  ]
}
Subject: ${input.subject}
Chapter: ${input.chapter}
Specific Topic: ${input.topic || 'Full Chapter'}
Difficulty: ${input.difficulty}
Target Length: ${input.length}${sourceSection}`;
}

export function buildFullNotesPrompt(
  input: NotesGenerationInput,
  topicSubset?: { id: string; groupLabel: string; title: string; focus: string }[],
): string {
  const countGuidance =
    input.length === 'Concise'
      ? '3-4 focused topics, 2 exam questions per mark category'
      : input.length === 'Detailed'
        ? '5-7 thorough topics, 3 exam questions per mark category'
        : '6-9 comprehensive topics with deep examples/numericals, 4 exam questions per mark category';

  const subsetNote = topicSubset
    ? `\n\nGENERATE ONLY THESE SPECIFIC TOPICS IN "topics":\n${JSON.stringify(topicSubset, null, 2)}`
    : '';

  const sourceSection = input.sourceText
    ? `\n\nUPLOADED STUDY MATERIAL (preserve accuracy, cover all topics):\n${input.sourceText.slice(0, 18000)}`
    : '';

  return `Generate complete Studyproject AI notes in strict JSON format (schemaVersion "1.0").
Subject: ${input.subject}
Chapter: ${input.chapter}
Topic Focus: ${input.topic || 'Complete Chapter'}
Difficulty: ${input.difficulty}
Depth & Length Target: ${countGuidance}${subsetNote}${sourceSection}

Return ONLY valid JSON. Do not wrap in markdown or add commentary.`;
}

export function buildRepairPrompt(rawJson: string, issues: string[]): string {
  return `The following NotesDocument JSON had validation issues:
${issues.map((i) => `- ${i}`).join('\n')}

Please fix ONLY the missing/invalid parts and return the complete, valid NotesDocument v1.0 JSON.
Original JSON:
${rawJson.slice(0, 20000)}`;
}

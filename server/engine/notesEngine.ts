import crypto from 'node:crypto';
import { decryptApiKey } from '../crypto.ts';
import { db } from '../db.ts';
import type { NotesGenerationInput, UserAIConfigRecord } from '../types.ts';
import {
  buildFullNotesPrompt,
  buildMasterSystemPrompt,
  buildOutlinePrompt,
  buildRepairPrompt,
} from './prompt.ts';
import { PROVIDER_ADAPTERS } from './providers/index.ts';
import type { NotesDocument } from './schema.ts';
import { extractJsonString, validateNotesJson } from './validator.ts';

export interface GenerationProgressEvent {
  stage: string;
  percent: number;
  detail: string;
}

export async function generateStructuredNotes(
  userId: string,
  input: NotesGenerationInput,
  onProgress?: (ev: GenerationProgressEvent) => void,
): Promise<{
  noteId: string;
  document: NotesDocument;
  providerUsed: string;
  modelUsed: string;
}> {
  const row = db
    .prepare('SELECT * FROM user_api_configs WHERE user_id = ?')
    .get(userId) as UserAIConfigRecord | undefined;

  if (!row) {
    throw new Error(
      'API_NOT_CONFIGURED: No AI provider API key is configured. Please configure one in Settings.',
    );
  }

  const apiKey = decryptApiKey(row.encrypted_api_key);
  const adapter = PROVIDER_ADAPTERS[row.provider];
  if (!adapter) {
    throw new Error(`Unsupported AI provider: ${row.provider}`);
  }

  const systemPrompt = buildMasterSystemPrompt(input.language);
  const isLongChapter =
    input.length === 'Comprehensive' ||
    (input.sourceText && input.sourceText.length > 7000);

  let finalDoc: NotesDocument | null = null;

  if (isLongChapter) {
    onProgress?.({
      stage: 'analyzing',
      percent: 18,
      detail: 'Analyzing chapter scope and extracting topic outline...',
    });

    const outlineRaw = await adapter.generateJson({
      apiKey,
      model: row.model,
      baseUrl: row.base_url,
      systemPrompt:
        'You are an academic curriculum architect. Return ONLY valid JSON.',
      userPrompt: buildOutlinePrompt(input),
      timeoutMs: 45000,
    });

    let outlineTopics: { id: string; groupLabel: string; title: string; focus: string }[] =
      [];
    try {
      const parsedOutline = JSON.parse(extractJsonString(outlineRaw)) as {
        outline?: { id: string; groupLabel: string; title: string; focus: string }[];
      };
      if (Array.isArray(parsedOutline.outline)) {
        outlineTopics = parsedOutline.outline;
      }
    } catch {
      outlineTopics = [];
    }

    if (outlineTopics.length >= 4) {
      const mid = Math.ceil(outlineTopics.length / 2);
      const part1Topics = outlineTopics.slice(0, mid);
      const part2Topics = outlineTopics.slice(mid);

      onProgress?.({
        stage: 'generating-part-1',
        percent: 42,
        detail: `Generating first ${part1Topics.length} topics & diagrams...`,
      });

      const rawPart1 = await adapter.generateJson({
        apiKey,
        model: row.model,
        baseUrl: row.base_url,
        systemPrompt,
        userPrompt: buildFullNotesPrompt(input, part1Topics),
      });

      onProgress?.({
        stage: 'generating-part-2',
        percent: 68,
        detail: `Generating remaining ${part2Topics.length} topics, exam Q&A & revision sheet...`,
      });

      const rawPart2 = await adapter.generateJson({
        apiKey,
        model: row.model,
        baseUrl: row.base_url,
        systemPrompt,
        userPrompt: buildFullNotesPrompt(input, part2Topics),
      });

      const val1 = validateNotesJson(rawPart1);
      const val2 = validateNotesJson(rawPart2);

      if (val1.document && val2.document) {
        finalDoc = {
          ...val2.document,
          chapterTitle: val1.document.chapterTitle || val2.document.chapterTitle,
          taglineQuote: val1.document.taglineQuote || val2.document.taglineQuote,
          overview: val1.document.overview || val2.document.overview,
          learningObjectives:
            val1.document.learningObjectives.length > 0
              ? val1.document.learningObjectives
              : val2.document.learningObjectives,
          topics: [...val1.document.topics, ...val2.document.topics],
        };
      }
    }
  }

  // Standard single-pass or fallback if outline merge didn't produce a doc
  if (!finalDoc) {
    onProgress?.({
      stage: 'generating',
      percent: 48,
      detail: 'Generating structured Hinglish notes, formulas & exam questions...',
    });

    const raw = await adapter.generateJson({
      apiKey,
      model: row.model,
      baseUrl: row.base_url,
      systemPrompt,
      userPrompt: buildFullNotesPrompt(input),
    });

    onProgress?.({
      stage: 'validating',
      percent: 78,
      detail: 'Validating JSON schema, formulas & diagram syntax...',
    });

    let validation = validateNotesJson(raw);

    // Controlled single repair attempt if validation found issues
    if (!validation.valid) {
      onProgress?.({
        stage: 'repairing',
        percent: 88,
        detail: 'Repairing incomplete sections for consistent quality...',
      });

      const repairedRaw = await adapter.generateJson({
        apiKey,
        model: row.model,
        baseUrl: row.base_url,
        systemPrompt,
        userPrompt: buildRepairPrompt(raw, validation.issues),
        timeoutMs: 60000,
      });
      const repairedValidation = validateNotesJson(repairedRaw);
      if (repairedValidation.document) {
        validation = repairedValidation;
      }
    }

    if (!validation.document) {
      throw new Error(
        `VALIDATION_FAILED: ${validation.issues.join('; ')}`,
      );
    }

    finalDoc = validation.document;
  }

  onProgress?.({
    stage: 'saving',
    percent: 96,
    detail: 'Saving notes to your Studyproject AI library...',
  });

  const noteId = crypto.randomUUID();
  const now = new Date().toISOString();

  db.prepare(
    `INSERT INTO generated_notes (
      id, user_id, subject, chapter, topic, difficulty, notes_length,
      language_pref, provider_used, model_used, title, notes_json,
      reading_progress, is_completed, bookmarks_json, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, '[]', ?, ?)`,
  ).run(
    noteId,
    userId,
    input.subject,
    input.chapter,
    input.topic || input.chapter,
    input.difficulty,
    input.length,
    input.language,
    row.provider,
    row.model,
    finalDoc.chapterTitle,
    JSON.stringify(finalDoc),
    now,
    now,
  );

  db.prepare(
    `INSERT INTO activity_logs (id, user_id, title, category, created_at)
     VALUES (?, ?, ?, 'notes', ?)`,
  ).run(
    crypto.randomUUID(),
    userId,
    `Generated HTML notes on "${finalDoc.chapterTitle}"`,
    now,
  );

  onProgress?.({
    stage: 'complete',
    percent: 100,
    detail: 'Notes ready!',
  });

  return {
    noteId,
    document: finalDoc,
    providerUsed: row.provider,
    modelUsed: row.model,
  };
}

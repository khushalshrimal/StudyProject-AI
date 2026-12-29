import type { AIProviderId, NotesGenerationInput } from '../types.ts';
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

export interface ResolvedProviderCredentials {
  provider: AIProviderId;
  model: string;
  baseUrl: string | null;
  apiKey: string;
}

export async function generateStructuredNotes(
  credentials: ResolvedProviderCredentials,
  input: NotesGenerationInput,
  onProgress?: (ev: GenerationProgressEvent) => void,
): Promise<{
  document: NotesDocument;
  providerUsed: string;
  modelUsed: string;
}> {
  const adapter = PROVIDER_ADAPTERS[credentials.provider];
  if (!adapter) {
    throw new Error(`Unsupported AI provider: ${credentials.provider}`);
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
      apiKey: credentials.apiKey,
      model: credentials.model,
      baseUrl: credentials.baseUrl,
      systemPrompt:
        'You are an academic curriculum architect. Return ONLY valid JSON.',
      userPrompt: buildOutlinePrompt(input),
      timeoutMs: 45000,
    });

    let outlineTopics: {
      id: string;
      groupLabel: string;
      title: string;
      focus: string;
    }[] = [];
    try {
      const parsedOutline = JSON.parse(extractJsonString(outlineRaw)) as {
        outline?: {
          id: string;
          groupLabel: string;
          title: string;
          focus: string;
        }[];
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
        apiKey: credentials.apiKey,
        model: credentials.model,
        baseUrl: credentials.baseUrl,
        systemPrompt,
        userPrompt: buildFullNotesPrompt(input, part1Topics),
      });

      onProgress?.({
        stage: 'generating-part-2',
        percent: 68,
        detail: `Generating remaining ${part2Topics.length} topics, exam Q&A & revision sheet...`,
      });

      const rawPart2 = await adapter.generateJson({
        apiKey: credentials.apiKey,
        model: credentials.model,
        baseUrl: credentials.baseUrl,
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

  if (!finalDoc) {
    onProgress?.({
      stage: 'generating',
      percent: 48,
      detail: 'Generating structured Hinglish notes, formulas & exam questions...',
    });

    const raw = await adapter.generateJson({
      apiKey: credentials.apiKey,
      model: credentials.model,
      baseUrl: credentials.baseUrl,
      systemPrompt,
      userPrompt: buildFullNotesPrompt(input),
    });

    onProgress?.({
      stage: 'validating',
      percent: 78,
      detail: 'Validating JSON schema, formulas & diagram syntax...',
    });

    let validation = validateNotesJson(raw);

    if (!validation.valid) {
      onProgress?.({
        stage: 'repairing',
        percent: 88,
        detail: 'Repairing incomplete sections for consistent quality...',
      });

      const repairedRaw = await adapter.generateJson({
        apiKey: credentials.apiKey,
        model: credentials.model,
        baseUrl: credentials.baseUrl,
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
      throw new Error(`VALIDATION_FAILED: ${validation.issues.join('; ')}`);
    }

    finalDoc = validation.document;
  }

  return {
    document: finalDoc,
    providerUsed: credentials.provider,
    modelUsed: credentials.model,
  };
}

import { Router } from 'express';
import multer from 'multer';
import { decryptApiKey } from '../crypto.ts';
import { extractDocumentText } from '../engine/extractor.ts';
import {
  generateStructuredNotes,
  type ResolvedProviderCredentials,
} from '../engine/notesEngine.ts';
import {
  createUserSupabaseClient,
  getAdminSupabaseClient,
  hasSupabaseSecretKey,
} from '../lib/supabase.ts';
import { requireAuth } from '../middleware/userContext.ts';
import type { AIProviderId, NotesGenerationInput } from '../types.ts';

const router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

router.get('/', requireAuth, async (req, res) => {
  try {
    const sb = createUserSupabaseClient(req.accessToken!);
    const { data, error } = await sb
      .from('notes')
      .select(
        'id, subject, chapter, topic, difficulty, notes_length, language_pref, provider_used, model_used, title, reading_progress, is_completed, created_at, updated_at',
      )
      .order('created_at', { ascending: false });

    if (error) throw error;
    return res.json({ notes: data || [] });
  } catch (err) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to load notes.',
    });
  }
});

router.get('/:id', requireAuth, async (req, res) => {
  try {
    const sb = createUserSupabaseClient(req.accessToken!);
    const { data: note, error } = await sb
      .from('notes')
      .select('*')
      .eq('id', req.params.id)
      .maybeSingle();

    if (error) throw error;
    if (!note) {
      return res.status(404).json({ error: 'Notes not found.' });
    }

    const { data: bmRows } = await sb
      .from('bookmarks')
      .select('section_id')
      .eq('note_id', note.id);

    return res.json({
      ...note,
      document: note.notes_json,
      bookmarks: (bmRows || []).map((b) => b.section_id),
    });
  } catch (err) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to load note.',
    });
  }
});

router.patch('/:id', requireAuth, async (req, res) => {
  try {
    const sb = createUserSupabaseClient(req.accessToken!);
    const { title, reading_progress, is_completed, bookmarks } = req.body as {
      title?: string;
      reading_progress?: number;
      is_completed?: boolean;
      bookmarks?: string[];
    };

    const { data: existing, error: findErr } = await sb
      .from('notes')
      .select('id')
      .eq('id', req.params.id)
      .maybeSingle();

    if (findErr) throw findErr;
    if (!existing) {
      return res.status(404).json({ error: 'Notes not found.' });
    }

    const updatePayload: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };

    if (typeof title === 'string' && title.trim()) {
      updatePayload.title = title.trim();
    }
    if (typeof reading_progress === 'number') {
      updatePayload.reading_progress = Math.max(
        0,
        Math.min(100, Math.round(reading_progress)),
      );
    }
    if (typeof is_completed === 'boolean') {
      updatePayload.is_completed = is_completed;
    }

    if (Object.keys(updatePayload).length > 1) {
      const { error: updErr } = await sb
        .from('notes')
        .update(updatePayload)
        .eq('id', req.params.id);
      if (updErr) throw updErr;
    }

    if (Array.isArray(bookmarks)) {
      await sb.from('bookmarks').delete().eq('note_id', req.params.id);
      if (bookmarks.length > 0) {
        const { error: bmErr } = await sb.from('bookmarks').insert(
          bookmarks.map((sectionId) => ({
            user_id: req.userId!,
            note_id: req.params.id,
            section_id: String(sectionId),
          })),
        );
        if (bmErr) throw bmErr;
      }
    }

    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to update note.',
    });
  }
});

router.delete('/:id', requireAuth, async (req, res) => {
  try {
    const sb = createUserSupabaseClient(req.accessToken!);
    const { error } = await sb.from('notes').delete().eq('id', req.params.id);
    if (error) throw error;
    return res.json({ deleted: true });
  } catch (err) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to delete note.',
    });
  }
});

router.post('/generate', upload.single('file'), async (req, res) => {
  const wantsStream = req.header('accept')?.includes('text/event-stream');

  const sendEvent = (event: string, data: unknown) => {
    if (wantsStream) {
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    }
  };

  if (wantsStream) {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();
  }

  try {
    if (req.invalidToken) {
      throw new Error('Invalid or expired session. Please log in again.');
    }

    let credentials: ResolvedProviderCredentials | null = null;

    if (!req.isGuest && req.userId) {
      if (!hasSupabaseSecretKey) {
        throw new Error(
          'SUPABASE_SECRET_KEY is not configured in .env.local for server-side API key retrieval.',
        );
      }
      const admin = getAdminSupabaseClient();
      const { data: secretRows, error: secErr } = await admin.rpc(
        'get_user_api_key_secret',
        { p_user_id: req.userId, p_key_id: null },
      );
      if (secErr) throw secErr;
      const row = secretRows?.[0];
      if (!row) {
        throw new Error(
          'API_NOT_CONFIGURED: No AI provider API key is configured. Please configure one in Settings.',
        );
      }
      credentials = {
        provider: row.provider as AIProviderId,
        model: row.model,
        baseUrl: row.base_url,
        apiKey: decryptApiKey(row.encrypted_api_key),
      };
    } else {
      // Guest mode: stateless generation using guest-supplied provider config
      const gProvider = String(req.body.guestProvider || '').trim() as AIProviderId;
      const gModel = String(req.body.guestModel || '').trim();
      const gBaseUrl = String(req.body.guestBaseUrl || '').trim() || null;
      const gApiKey = String(req.body.guestApiKey || '').trim();

      if (!gProvider || !gModel || !gApiKey) {
        throw new Error(
          'API_NOT_CONFIGURED: Please configure your AI provider API key in Settings before generating notes.',
        );
      }
      credentials = {
        provider: gProvider,
        model: gModel,
        baseUrl: gBaseUrl,
        apiKey: gApiKey,
      };
    }

    const subject = String(req.body.subject || '').trim();
    const chapter = String(req.body.chapter || '').trim();
    const topic = String(req.body.topic || '').trim();
    const difficulty = (req.body.difficulty ||
      'Exam-Oriented') as NotesGenerationInput['difficulty'];
    const length = (req.body.length ||
      'Detailed') as NotesGenerationInput['length'];
    const language = (req.body.language ||
      'Hinglish') as NotesGenerationInput['language'];
    const pastedText = String(req.body.pastedText || '').trim();

    let extractedFileText = '';
    if (req.file) {
      sendEvent('progress', {
        stage: 'extracting',
        percent: 10,
        detail: `Extracting text from ${req.file.originalname}...`,
      });
      extractedFileText = await extractDocumentText(req.file);
      if (!extractedFileText) {
        throw new Error('Uploaded file did not contain readable text.');
      }
    }

    const combinedSource = [pastedText, extractedFileText]
      .filter(Boolean)
      .join('\n\n');

    if (!subject && !chapter && !topic && !combinedSource) {
      throw new Error(
        'Please provide a subject/chapter/topic or upload/paste study material.',
      );
    }

    const result = await generateStructuredNotes(
      credentials,
      {
        subject: subject || 'General Studies',
        chapter: chapter || topic || 'Study Notes',
        topic,
        difficulty,
        length,
        language,
        sourceText: combinedSource || undefined,
      },
      (progress) => sendEvent('progress', progress),
    );

    // Authenticated users persist directly to Supabase PostgreSQL via RLS
    if (!req.isGuest && req.userId && req.accessToken) {
      sendEvent('progress', {
        stage: 'saving',
        percent: 96,
        detail: 'Saving notes to your cloud library...',
      });

      const sb = createUserSupabaseClient(req.accessToken);
      const { data: inserted, error: insErr } = await sb
        .from('notes')
        .insert({
          user_id: req.userId,
          subject: subject || 'General Studies',
          chapter: chapter || topic || 'Study Notes',
          topic: topic || chapter || 'Study Notes',
          difficulty,
          notes_length: length,
          language_pref: language,
          provider_used: result.providerUsed,
          model_used: result.modelUsed,
          title: result.document.chapterTitle,
          notes_json: result.document,
          reading_progress: 0,
          is_completed: false,
        })
        .select('id')
        .single();

      if (insErr || !inserted) {
        throw new Error(insErr?.message || 'Failed to save generated notes.');
      }

      await sb.from('activity_logs').insert({
        user_id: req.userId,
        title: `Generated HTML notes on "${result.document.chapterTitle}"`,
        category: 'notes',
      });

      sendEvent('progress', {
        stage: 'complete',
        percent: 100,
        detail: 'Notes ready!',
      });

      if (wantsStream) {
        sendEvent('done', {
          noteId: inserted.id,
          providerUsed: result.providerUsed,
          modelUsed: result.modelUsed,
          isGuest: false,
        });
        return res.end();
      }

      return res.json({
        noteId: inserted.id,
        document: result.document,
        providerUsed: result.providerUsed,
        modelUsed: result.modelUsed,
      });
    }

    // Guest users receive the generated document to save locally in IndexedDB
    sendEvent('progress', {
      stage: 'complete',
      percent: 100,
      detail: 'Notes ready!',
    });

    if (wantsStream) {
      sendEvent('done', {
        isGuest: true,
        document: result.document,
        providerUsed: result.providerUsed,
        modelUsed: result.modelUsed,
      });
      return res.end();
    }

    return res.json({
      isGuest: true,
      document: result.document,
      providerUsed: result.providerUsed,
      modelUsed: result.modelUsed,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Failed to generate notes.';

    if (wantsStream) {
      sendEvent('error', { error: message });
      return res.end();
    }

    const status = message.startsWith('API_NOT_CONFIGURED')
      ? 412
      : message.startsWith('INVALID_API_KEY')
        ? 401
        : 400;

    return res.status(status).json({ error: message });
  }
});

export default router;

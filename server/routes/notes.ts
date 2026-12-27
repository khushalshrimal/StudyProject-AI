import { Router } from 'express';
import multer from 'multer';
import { db } from '../db.ts';
import { extractDocumentText } from '../engine/extractor.ts';
import { generateStructuredNotes } from '../engine/notesEngine.ts';
import type { NotesGenerationInput } from '../types.ts';

const router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB
});

router.get('/', (req, res) => {
  const rows = db
    .prepare(
      `SELECT id, subject, chapter, topic, difficulty, notes_length, language_pref,
              provider_used, model_used, title, reading_progress, is_completed,
              created_at, updated_at
       FROM generated_notes
       WHERE user_id = ?
       ORDER BY created_at DESC`,
    )
    .all(req.userId);

  return res.json({ notes: rows });
});

router.get('/:id', (req, res) => {
  const row = db
    .prepare('SELECT * FROM generated_notes WHERE id = ? AND user_id = ?')
    .get(req.params.id, req.userId) as Record<string, unknown> | undefined;

  if (!row) {
    return res.status(404).json({ error: 'Notes not found.' });
  }

  return res.json({
    ...row,
    document: JSON.parse(String(row.notes_json)),
    bookmarks: JSON.parse(String(row.bookmarks_json || '[]')),
  });
});

router.patch('/:id', (req, res) => {
  const { title, reading_progress, is_completed, bookmarks } = req.body as {
    title?: string;
    reading_progress?: number;
    is_completed?: boolean;
    bookmarks?: string[];
  };

  const existing = db
    .prepare('SELECT id FROM generated_notes WHERE id = ? AND user_id = ?')
    .get(req.params.id, req.userId);

  if (!existing) {
    return res.status(404).json({ error: 'Notes not found.' });
  }

  const now = new Date().toISOString();

  if (typeof title === 'string' && title.trim()) {
    db.prepare(
      'UPDATE generated_notes SET title = ?, updated_at = ? WHERE id = ? AND user_id = ?',
    ).run(title.trim(), now, req.params.id, req.userId);
  }
  if (typeof reading_progress === 'number') {
    const clamped = Math.max(0, Math.min(100, Math.round(reading_progress)));
    db.prepare(
      'UPDATE generated_notes SET reading_progress = ?, updated_at = ? WHERE id = ? AND user_id = ?',
    ).run(clamped, now, req.params.id, req.userId);
  }
  if (typeof is_completed === 'boolean') {
    db.prepare(
      'UPDATE generated_notes SET is_completed = ?, updated_at = ? WHERE id = ? AND user_id = ?',
    ).run(is_completed ? 1 : 0, now, req.params.id, req.userId);
  }
  if (Array.isArray(bookmarks)) {
    db.prepare(
      'UPDATE generated_notes SET bookmarks_json = ?, updated_at = ? WHERE id = ? AND user_id = ?',
    ).run(JSON.stringify(bookmarks.map(String)), now, req.params.id, req.userId);
  }

  return res.json({ ok: true });
});

router.delete('/:id', (req, res) => {
  db.prepare('DELETE FROM generated_notes WHERE id = ? AND user_id = ?').run(
    req.params.id,
    req.userId,
  );
  return res.json({ deleted: true });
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
    const subject = String(req.body.subject || '').trim();
    const chapter = String(req.body.chapter || '').trim();
    const topic = String(req.body.topic || '').trim();
    const difficulty = (req.body.difficulty || 'Exam-Oriented') as NotesGenerationInput['difficulty'];
    const length = (req.body.length || 'Detailed') as NotesGenerationInput['length'];
    const language = (req.body.language || 'Hinglish') as NotesGenerationInput['language'];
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
      req.userId,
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

    if (wantsStream) {
      sendEvent('done', {
        noteId: result.noteId,
        providerUsed: result.providerUsed,
        modelUsed: result.modelUsed,
      });
      return res.end();
    }

    return res.json(result);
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

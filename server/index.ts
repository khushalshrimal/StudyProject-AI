import './env.ts';
import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import { createUserSupabaseClient } from './lib/supabase.ts';
import { requireAuth, userContextMiddleware } from './middleware/userContext.ts';
import attendanceRouter from './routes/attendance.ts';
import notesRouter from './routes/notes.ts';
import settingsRouter from './routes/settings.ts';

const app = express();
const PORT = Number(process.env.PORT || 3001);

app.use(cors());
app.use(express.json({ limit: '2mb' }));
app.use(userContextMiddleware);

const aiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many AI requests. Please wait a minute and try again.' },
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'studyproject-ai-engine' });
});

app.get('/api/activity', requireAuth, async (req, res) => {
  try {
    const sb = createUserSupabaseClient(req.accessToken!);
    const { data, error } = await sb
      .from('activity_logs')
      .select('id, title, category, created_at')
      .order('created_at', { ascending: false })
      .limit(15);
    if (error) throw error;
    return res.json({ activity: data || [] });
  } catch (err) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to load activity.',
    });
  }
});

app.use('/api/settings/ai/test', aiLimiter);
app.use('/api/notes/generate', aiLimiter);

app.use('/api/settings', settingsRouter);
app.use('/api/notes', notesRouter);
app.use('/api/attendance', attendanceRouter);

app.use(
  (
    err: Error,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction,
  ) => {
    res.status(500).json({ error: err.message || 'Internal server error' });
  },
);

app.listen(PORT, () => {
  console.log(`Studyproject AI backend listening on http://localhost:${PORT}`);
});

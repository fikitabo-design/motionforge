import cors from 'cors';
import dotenv from 'dotenv';
import express from 'express';
import { z } from 'zod';
import { generateCarousel } from './providers/carousel';

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT) || 3001;

app.use(cors({ origin: ['http://localhost:5173', 'http://127.0.0.1:5173'] }));
app.use(express.json({ limit: '1mb' }));

// Rate limiter sederhana berbasis IP (maks 30 permintaan / menit)
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 30;
const ipHits = new Map<string, number[]>();

async function isOllamaReady(): Promise<boolean> {
  const baseUrl = process.env.OLLAMA_BASE_URL || 'http://localhost:11434';
  const model = process.env.OLLAMA_MODEL || 'qwen2.5-coder:3b';
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3_000);

  try {
    const response = await fetch(`${baseUrl}/api/tags`, { signal: controller.signal });
    if (!response.ok) return false;
    const data: unknown = await response.json();
    if (!data || typeof data !== 'object' || !('models' in data)) return false;
    const models = (data as { models?: unknown }).models;
    return Array.isArray(models) &&
      models.some(
        (entry) =>
          typeof entry === 'object' &&
          entry !== null &&
          'name' in entry &&
          entry.name === model
      );
  } catch {
    return false;
  } finally {
    clearTimeout(timeout);
  }
}

app.use('/api', (req, res, next) => {
  if (req.method === 'GET') {
    next();
    return;
  }
  const ip = req.ip || 'local';
  const now = Date.now();
  const timestamps = (ipHits.get(ip) ?? []).filter((t) => now - t < RATE_WINDOW_MS);
  if (timestamps.length >= RATE_MAX_REQUESTS) {
    res.status(429).json({
      ok: false,
      code: 'RATE_LIMITED',
      error: 'Terlalu banyak permintaan. Tunggu sebentar sebelum mencoba lagi.',
    });
    return;
  }
  timestamps.push(now);
  ipHits.set(ip, timestamps);
  next();
});

app.get('/api/health', async (_req, res) => {
  const ready = await isOllamaReady();
  res.status(ready ? 200 : 503).json({
    ok: ready,
    provider: 'ollama',
  });
});

app.post('/api/generate-carousel', async (req, res) => {
  const bodySchema = z.object({
    script: z.string().trim().min(3).max(12_000),
    slideCount: z.number().int().min(3).max(12),
    aspectRatio: z.enum(['9:16', '16:9']),
    brand: z.object({
      logoDataUrl: z.string().optional(),
      handle: z.string().optional(),
      primaryColor: z.string().optional(),
      accentColor: z.string().optional(),
      bgColor: z.string().optional(),
      textColor: z.string().optional(),
      fontStyle: z.enum(['modern_bold', 'editorial', 'playful']).optional(),
    }).optional(),
    character: z.object({
      type: z.enum(['none', 'robot', 'custom']),
      customImageUrl: z.string().optional(),
      offsetX: z.number().min(-300).max(300).default(0),
      offsetY: z.number().min(-300).max(300).default(0),
    }).optional(),
    audio: z.object({
      enabled: z.boolean(),
      includeSilentVersion: z.boolean(),
      mood: z.enum(['ceria', 'tenang', 'semangat', 'serius']),
    }).optional(),
  });
  const parsed = bodySchema.safeParse(req.body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const field = issue?.path.join('.');
    res.status(400).json({
      error: field && issue
        ? `Input ${field}: ${issue.message}`
        : issue?.message || 'Input request tidak valid.',
    });
    return;
  }
  try {
    const { script, slideCount, aspectRatio, brand, character, audio } = parsed.data;
    const project = await generateCarousel(
      script,
      slideCount,
      aspectRatio,
      brand,
      character,
      audio,
    );
    res.json({ ok: true, project });
  } catch (error) {
    const detail = error instanceof Error ? error.message : '';
    const ollamaUnavailable =
      /Ollama|fetch|ECONN|merespons|terhubung/i.test(detail);
    res.status(502).json({
      error: ollamaUnavailable
        ? 'Ollama belum siap. MotionForge akan menggunakan Mode Offline.'
        : 'Gagal membuat carousel. Silakan coba lagi.',
    });
  }
});

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'Endpoint API tidak ditemukan.' });
});

app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  void _next;
  const details =
    typeof err === 'object' && err !== null
      ? (err as { type?: unknown; status?: unknown })
      : {};
  const status =
    typeof details.status === 'number' && details.status >= 400 && details.status < 600
      ? details.status
      : 500;
  const message =
    details.type === 'entity.parse.failed'
      ? 'Request body harus berupa JSON yang valid.'
      : details.type === 'entity.too.large'
        ? 'Request body terlalu besar.'
        : status >= 500
          ? 'Terjadi kesalahan internal server. Silakan coba lagi.'
          : 'Permintaan tidak dapat diproses.';
  res.status(status).json({ error: message });
});

app.listen(PORT, () => {
  console.log(`[MotionForge API] Server aktif di http://localhost:${PORT}`);
});

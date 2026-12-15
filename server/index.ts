import cors from 'cors';
import dotenv from 'dotenv';
import express from 'express';
import { z } from 'zod';
import { CarouselProjectSchema } from '../src/schema/carousel';
import { createMockCarousel, generateCarouselWithOllama } from './providers/carousel';

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT) || 3001;

app.use(cors({ origin: ['http://localhost:5173', 'http://127.0.0.1:5173'] }));
app.use(express.json({ limit: '1mb' }));

// Rate limiter sederhana berbasis IP (maks 30 permintaan / menit)
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 30;
const ipHits = new Map<string, number[]>();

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

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, provider: process.env.AI_PROVIDER || 'ollama' });
});

app.post('/api/generate-carousel', async (req, res) => {
  const bodySchema = z.object({
    script: z.string().min(3),
    slideCount: z.number().int().min(3).max(12),
    aspectRatio: z.enum(['4:5', '9:16', '1:1']),
    brand: z.object({
      logoDataUrl: z.string().optional(),
      handle: z.string().optional(),
      primaryColor: z.string().optional(),
      accentColor: z.string().optional(),
      bgColor: z.string().optional(),
      fontStyle: z.enum(['modern_bold', 'editorial', 'playful']).optional(),
    }).optional(),
    character: z.object({
      type: z.enum(['none', 'floating_robot', 'custom_image']),
      customImageUrl: z.string().optional(),
    }).optional(),
    audio: z.object({
      enabled: z.boolean(),
      includeSilentVersion: z.boolean(),
      mood: z.enum(['ceria', 'tenang', 'semangat', 'serius']),
    }).optional(),
  });
  const parsed = bodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: parsed.error.issues[0]?.message || 'Input tidak valid' });
    return;
  }
  try {
    const { script, slideCount, aspectRatio, brand, character, audio } = parsed.data;
    let project;
    try {
      project = await generateCarouselWithOllama(script, slideCount, aspectRatio);
      if (brand) project = CarouselProjectSchema.parse({ ...project, brand: { ...project.brand, ...brand } });
      if (character) project = CarouselProjectSchema.parse({ ...project, character });
      if (audio) project = CarouselProjectSchema.parse({ ...project, audio });
    } catch {
      project = createMockCarousel(script, slideCount, aspectRatio, brand, character, audio);
    }
    res.json({ ok: true, project });
  } catch (error) {
    res.status(500).json({ ok: false, error: error instanceof Error ? error.message : 'Gagal membuat carousel' });
  }
});

app.use((err: unknown, _req: express.Request, res: express.Response, next: express.NextFunction) => {
  void next;
  const message = err instanceof Error ? err.message : 'Terjadi kesalahan internal server';
  res.status(500).json({ ok: false, code: 'SERVER_ERROR', error: message });
});

app.listen(PORT, () => {
  console.log(`[MotionForge API] Server aktif di http://localhost:${PORT}`);
});

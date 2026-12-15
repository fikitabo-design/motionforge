import { Router } from 'express';
import { z } from 'zod';
import type { LLMMessage } from '../../src/ai/retry';
import {
  buildUserGenerationMessage,
  MOTION_DESIGNER_SYSTEM_PROMPT,
} from '../../src/ai/systemPrompt';
import {
  ASPECT_RATIOS,
  ASPECT_RATIO_DIMENSIONS,
  SceneSpecSchema,
} from '../../src/schema/sceneSpec';
import { getProvider, getProviderStatus } from '../providers';
import { generateSceneWithProvider } from '../providers/generation';

const router = Router();

function sanitizeText(input: string): string {
  const withoutTags = input.replace(/<[^>]*>/g, '');
  let cleaned = '';
  for (const ch of withoutTags) {
    const code = ch.charCodeAt(0);
    cleaned += code < 32 || code === 127 ? ' ' : ch;
  }
  return cleaned.trim();
}

const GenerateRequestSchema = z.object({
  prompt: z.string().trim().min(3, 'Prompt minimal 3 karakter').max(1000, 'Prompt maksimal 1000 karakter'),
  aspectRatio: z.enum(ASPECT_RATIOS).optional(),
  durationMs: z.number().int().min(500).max(60000).optional(),
  fps: z.number().int().min(12).max(120).optional(),
  paletteColors: z.array(z.string().max(32)).max(6).optional(),
  fontFamily: z.string().max(80).optional(),
  useDemoMode: z.boolean().optional(),
  brandKit: z
    .object({
      brandName: z.string().max(120).optional(),
      primaryColor: z.string().max(32).optional(),
      secondaryColor: z.string().max(32).optional(),
      defaultFont: z.string().max(80).optional(),
    })
    .optional(),
});

router.get('/health', (_req, res) => {
  res.json({
    ok: true,
    status: getProviderStatus(),
  });
});

router.post('/generate', async (req, res) => {
  const parsed = GenerateRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      ok: false,
      code: 'INVALID_INPUT',
      error: parsed.error.issues.map((i) => i.message).join('; '),
    });
    return;
  }

  const data = parsed.data;
  const cleanPrompt = sanitizeText(data.prompt);
  if (cleanPrompt.length < 3) {
    res.status(400).json({
      ok: false,
      code: 'INVALID_INPUT',
      error: 'Prompt tidak boleh kosong setelah sanitasi.',
    });
    return;
  }

  const provider = getProvider(data.useDemoMode ? 'mock' : undefined);

  if (!provider.isConfigured()) {
    res.status(503).json({
      ok: false,
      code: 'MISSING_API_KEY',
      provider: provider.id,
      error:
        'GEMINI_API_KEY belum dikonfigurasi di file .env server. Tambahkan GEMINI_API_KEY (gratis di Google AI Studio), ubah AI_PROVIDER=ollama, atau aktifkan Mode Demo Offline untuk mencoba tanpa API key.',
    });
    return;
  }

  const messages: LLMMessage[] = [
    { role: 'system', content: MOTION_DESIGNER_SYSTEM_PROMPT },
    {
      role: 'user',
      content: buildUserGenerationMessage({
        prompt: cleanPrompt,
        aspectRatio: data.aspectRatio,
        durationMs: data.durationMs,
        fps: data.fps,
        paletteColors: data.paletteColors,
        fontFamily: data.fontFamily,
        brandKit: data.brandKit,
      }),
    },
  ];

  const generated = await generateSceneWithProvider(provider, messages, 0.7);
  const { result } = generated;

  if (!result.ok) {
    res.status(422).json({
      ok: false,
      code: 'VALIDATION_FAILED',
      error: result.error,
      attempts: result.attempts,
      rawErrors: result.rawErrors,
    });
    return;
  }

  // Pastikan dimensi kanvas selaras dengan rasio yang diminta
  const finalSpec = result.spec;
  if (data.aspectRatio && finalSpec.meta.aspectRatio !== data.aspectRatio) {
    finalSpec.meta.aspectRatio = data.aspectRatio;
    finalSpec.canvas.width = ASPECT_RATIO_DIMENSIONS[data.aspectRatio].width;
    finalSpec.canvas.height = ASPECT_RATIO_DIMENSIONS[data.aspectRatio].height;
  }

  res.json({
    ok: true,
    spec: finalSpec,
    meta: {
      provider: generated.provider.id,
      model: generated.provider.model,
      attempts: result.attempts,
      ...(generated.fallbackUsed ? { fallback: { from: 'ollama', to: 'mock' } } : {}),
    },
  });
});

const VARIATION_DIRECTIVES = [
  { id: 'v1', label: 'Minimalis & Elegan', note: 'Variasi gaya: 1 — Minimalis bersih, ruang lega, transisi power3.out halus.' },
  { id: 'v2', label: 'Dinamis & Overshoot', note: 'Variasi gaya: 2 — Gerakan energik dengan overshoot back.out dan stagger rapat.' },
  { id: 'v3', label: 'Kontras & Tegas', note: 'Variasi gaya: 3 — Palet kontras tinggi, tipografi tebal, aksen visual kuat.' },
];

router.post('/variations', async (req, res) => {
  const parsed = GenerateRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      ok: false,
      code: 'INVALID_INPUT',
      error: parsed.error.issues.map((i) => i.message).join('; '),
    });
    return;
  }

  const data = parsed.data;
  const cleanPrompt = sanitizeText(data.prompt);
  const provider = getProvider(data.useDemoMode ? 'mock' : undefined);

  if (!provider.isConfigured()) {
    res.status(503).json({
      ok: false,
      code: 'MISSING_API_KEY',
      error: 'GEMINI_API_KEY belum diisi di .env atau aktifkan Mode Demo Offline.',
    });
    return;
  }

  const baseUserMsg = buildUserGenerationMessage({
    prompt: cleanPrompt,
    aspectRatio: data.aspectRatio,
    durationMs: data.durationMs,
    fps: data.fps,
    paletteColors: data.paletteColors,
    fontFamily: data.fontFamily,
    brandKit: data.brandKit,
  });

  let fallbackUsed = false;
  const actualProviders = new Map<string, string>();
  const settled = await Promise.all(
    VARIATION_DIRECTIVES.map(async (variant, idx) => {
      const messages: LLMMessage[] = [
        { role: 'system', content: MOTION_DESIGNER_SYSTEM_PROMPT },
        { role: 'user', content: `${baseUserMsg}\n${variant.note}` },
      ];
      const generated = await generateSceneWithProvider(provider, messages, 0.7 + idx * 0.12);
      fallbackUsed = fallbackUsed || generated.fallbackUsed;
      const { result } = generated;
      if (!result.ok) return null;
      actualProviders.set(generated.provider.id, generated.provider.model);
      const spec = result.spec;
      if (data.aspectRatio && spec.meta.aspectRatio !== data.aspectRatio) {
        spec.meta.aspectRatio = data.aspectRatio;
        spec.canvas.width = ASPECT_RATIO_DIMENSIONS[data.aspectRatio].width;
        spec.canvas.height = ASPECT_RATIO_DIMENSIONS[data.aspectRatio].height;
      }
      return { id: variant.id, label: variant.label, spec };
    })
  );

  const variations = settled.filter((v): v is NonNullable<typeof v> => v !== null);
  if (variations.length === 0) {
    res.status(422).json({
      ok: false,
      code: 'VARIATIONS_FAILED',
      error: 'Gagal membuat variasi dari prompt tersebut. Coba ubah deskripsi Anda.',
    });
    return;
  }

  res.json({
    ok: true,
    variations,
    meta: {
      provider: actualProviders.size === 1 ? [...actualProviders.keys()][0] : 'mixed',
      model: [...actualProviders.values()].join(', '),
      ...(fallbackUsed ? { fallback: { from: 'ollama', to: 'mock' } } : {}),
    },
  });
});

const RefineRequestSchema = z.object({
  currentSpec: SceneSpecSchema,
  instruction: z.string().trim().min(3, 'Instruksi perbaikan minimal 3 karakter').max(500),
  useDemoMode: z.boolean().optional(),
  brandKit: GenerateRequestSchema.shape.brandKit,
});

router.post('/refine', async (req, res) => {
  const parsed = RefineRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      ok: false,
      code: 'INVALID_INPUT',
      error: parsed.error.issues.map((i) => i.message).join('; '),
    });
    return;
  }

  const data = parsed.data;
  const cleanInstruction = sanitizeText(data.instruction);
  const provider = getProvider(data.useDemoMode ? 'mock' : undefined);

  if (!provider.isConfigured()) {
    res.status(503).json({
      ok: false,
      code: 'MISSING_API_KEY',
      error: 'GEMINI_API_KEY belum diisi di .env atau aktifkan Mode Demo Offline.',
    });
    return;
  }

  const userMsg = [
    `Perbaiki dan modifikasi Scene Spec JSON berikut sesuai instruksi pengguna tanpa merusak struktur schema.`,
    `Instruksi Perbaikan: "${cleanInstruction}"`,
    data.brandKit?.brandName ? `Brand Kit aktif: ${JSON.stringify(data.brandKit)}` : '',
    `Scene Spec saat ini:\n${JSON.stringify(data.currentSpec)}`,
    `Keluarkan HANYA objek JSON Scene Spec hasil revisi yang valid.`,
  ]
    .filter(Boolean)
    .join('\n\n');

  const messages: LLMMessage[] = [
    { role: 'system', content: MOTION_DESIGNER_SYSTEM_PROMPT },
    { role: 'user', content: userMsg },
  ];

  const generated = await generateSceneWithProvider(provider, messages, 0.55);
  const { result } = generated;
  if (!result.ok) {
    res.status(422).json({
      ok: false,
      code: 'VALIDATION_FAILED',
      error: result.error,
      attempts: result.attempts,
    });
    return;
  }

  res.json({
    ok: true,
    spec: result.spec,
    meta: {
      provider: generated.provider.id,
      model: generated.provider.model,
      attempts: result.attempts,
      ...(generated.fallbackUsed ? { fallback: { from: 'ollama', to: 'mock' } } : {}),
    },
  });
});

export default router;

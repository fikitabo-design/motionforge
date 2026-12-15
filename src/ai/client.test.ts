import { afterEach, describe, expect, it, vi } from 'vitest';
import { generateSceneWithAI, type GeneratePayload } from './client';

const payload: GeneratePayload = {
  prompt: 'logo reveal minimalis',
  aspectRatio: '16:9',
  durationMs: 4000,
  fps: 30,
  paletteColors: ['#2563eb'],
  fontFamily: 'Inter',
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('generateSceneWithAI error reporting', () => {
  it('returns the backend provider error for the UI to display', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ ok: false, code: 'PROVIDER_ERROR', error: 'Ollama tidak dapat dijangkau.' }), {
          status: 503,
          headers: { 'Content-Type': 'application/json' },
        })
      )
    );

    await expect(generateSceneWithAI(payload)).resolves.toMatchObject({
      ok: false,
      code: 'PROVIDER_ERROR',
      error: 'Ollama tidak dapat dijangkau.',
    });
  });

  it('returns an explicit connection error when the API request cannot reach the server', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));

    await expect(generateSceneWithAI(payload)).resolves.toMatchObject({
      ok: false,
      code: 'NETWORK_ERROR',
      error:
        'Tidak dapat terhubung ke backend MotionForge. Pastikan server API berjalan. Detail: Failed to fetch',
    });
  });
});

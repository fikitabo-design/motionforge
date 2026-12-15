import { afterEach, describe, expect, it, vi } from 'vitest';
import { PRESET_LOWER_THIRD_CORPORATE } from '../../src/presets/phase1Presets';
import { OllamaProvider } from './ollama';
import { generateSceneWithProvider } from './generation';

const messages = [
  { role: 'system' as const, content: 'Return a valid SceneSpec as JSON.' },
  {
    role: 'user' as const,
    content: 'Prompt: "buat lower third hijau"\nRasio wajib: 16:9\nDurasi wajib (ms): 4000\nFPS: 30',
  },
];

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('Ollama generation', () => {
  it('falls back to Mock Demo when the Ollama connection is unavailable', async () => {
    vi.stubEnv('OLLAMA_MODEL', 'qwen2.5-coder:3b');
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('fetch failed')));

    const generated = await generateSceneWithProvider(new OllamaProvider(), messages, 0.7);

    expect(generated.fallbackUsed).toBe(true);
    expect(generated.provider.id).toBe('mock');
    expect(generated.result.ok).toBe(true);
  });

  it('uses compact JSON settings and retries one invalid SceneSpec with Zod feedback', async () => {
    const invalid = JSON.stringify({
      ...PRESET_LOWER_THIRD_CORPORATE,
      elements: PRESET_LOWER_THIRD_CORPORATE.elements.map((element, index) =>
        index === 0 ? { ...element, type: 'invalid' } : element
      ),
      editableParams: [{}],
    });
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ message: { content: invalid } }) })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ message: { content: JSON.stringify(PRESET_LOWER_THIRD_CORPORATE) } }),
      });
    vi.stubEnv('OLLAMA_MODEL', 'qwen2.5-coder:3b');
    vi.stubGlobal('fetch', fetchMock);

    const generated = await generateSceneWithProvider(new OllamaProvider(), messages, 0.7);

    expect(generated.result.ok).toBe(true);
    expect(generated.result.attempts).toBe(2);
    expect(generated.provider.id).toBe('ollama');
    expect(generated.fallbackUsed).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    for (const [, init] of fetchMock.mock.calls as [string, RequestInit][]) {
      const request = JSON.parse(String(init.body));
      expect(request).toMatchObject({
        format: 'json',
        keep_alive: '10m',
        options: { temperature: 0.2, num_ctx: 4096, num_predict: 1536 },
      });
    }

    const [, retryInit] = fetchMock.mock.calls[1] as [string, RequestInit];
    const retryRequest = JSON.parse(String(retryInit.body));
    const retryMessage = retryRequest.messages.find(
      (message: { role: string; content: string }) => message.role === 'user' && message.content.includes('schema Zod')
    );
    expect(retryMessage?.content).toContain('elemen tidak sesuai schema');
    expect(retryMessage?.content).toContain('editableParams.0.id');
  });

  it('does not silently fall back for an Ollama HTTP/model error', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 404,
        text: async () => 'model not found',
      })
    );

    const generated = await generateSceneWithProvider(new OllamaProvider(), messages, 0.7);

    expect(generated.fallbackUsed).toBe(false);
    expect(generated.provider.id).toBe('ollama');
    expect(generated.result.ok).toBe(false);
    expect(generated.result.attempts).toBe(2);
  });
});

import { afterEach, describe, expect, it, vi } from 'vitest';
import { getProvider, getProviderStatus } from '../server/providers';
import { GeminiProvider } from '../server/providers/gemini';
import { OllamaProvider } from '../server/providers/ollama';

const messages = [
  { role: 'system' as const, content: 'Return JSON.' },
  { role: 'user' as const, content: 'Create a scene.' },
];

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('AI provider selection', () => {
  it('falls back to Mock Demo when Gemini is selected without an API key', () => {
    vi.stubEnv('AI_PROVIDER', 'gemini');
    vi.stubEnv('GEMINI_API_KEY', '');

    expect(getProvider().id).toBe('mock');
    expect(getProviderStatus()).toMatchObject({
      activeProvider: 'mock',
      configured: true,
      geminiKeyPresent: false,
    });
  });

  it('keeps Ollama selected when it is the active provider and Gemini has no key', () => {
    vi.stubEnv('AI_PROVIDER', 'ollama');
    vi.stubEnv('GEMINI_API_KEY', '');

    expect(getProvider().id).toBe('ollama');
    expect(getProviderStatus().activeProvider).toBe('ollama');
  });

  it('uses Gemini when the API key is configured', () => {
    vi.stubEnv('AI_PROVIDER', 'gemini');
    vi.stubEnv('GEMINI_API_KEY', 'test-key');

    expect(getProvider().id).toBe('gemini');
  });

  it('explains that Gemini could not be reached when its network request fails', async () => {
    vi.stubEnv('GEMINI_API_KEY', 'test-key');
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('fetch failed')));

    await expect(new GeminiProvider().generateJson(messages)).rejects.toThrow(
      'Tidak dapat menghubungi Gemini API. Periksa koneksi internet. Detail: fetch failed'
    );
  });

  it('explains how to restore a stopped Ollama provider', async () => {
    vi.stubEnv('OLLAMA_BASE_URL', 'http://localhost:11434');
    vi.stubEnv('OLLAMA_MODEL', 'qwen2.5-coder:7b');
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('fetch failed')));

    await expect(new OllamaProvider().generateJson(messages)).rejects.toThrow(
      'Ollama tidak dapat dijangkau di http://localhost:11434. Pastikan Ollama berjalan dan model "qwen2.5-coder:7b" tersedia. Detail: fetch failed'
    );
  });
});

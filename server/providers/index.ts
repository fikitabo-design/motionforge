import { GeminiProvider } from './gemini';
import { MockDemoProvider } from './mock';
import { OllamaProvider } from './ollama';
import type { AIProviderId, ProviderStatus, SceneAIProvider } from './types';

const gemini = new GeminiProvider();
const ollama = new OllamaProvider();
const mock = new MockDemoProvider();

export function getActiveProviderId(): AIProviderId {
  const envVal = process.env.AI_PROVIDER?.trim().toLowerCase();
  if (envVal === 'ollama') return 'ollama';
  if (envVal === 'mock') return 'mock';
  return 'gemini';
}

export function getProvider(override?: AIProviderId): SceneAIProvider {
  const id = override ?? getActiveProviderId();
  if (id === 'ollama') return ollama;
  if (id === 'mock') return mock;
  return gemini.isConfigured() ? gemini : mock;
}

export function getProviderStatus(): ProviderStatus {
  const active = getProvider();
  return {
    activeProvider: active.id,
    label: active.label,
    model: active.model,
    configured: active.isConfigured(),
    geminiKeyPresent: gemini.isConfigured(),
    ollamaBaseUrl: ollama.baseUrl,
  };
}

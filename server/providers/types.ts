import type { LLMMessage } from '../../src/ai/retry';

export type AIProviderId = 'gemini' | 'ollama' | 'mock';

export class ProviderConnectionError extends Error {
  constructor(providerId: AIProviderId, message: string) {
    super(message);
    this.name = 'ProviderConnectionError';
    this.providerId = providerId;
  }

  readonly providerId: AIProviderId;
}

export interface SceneAIProvider {
  readonly id: AIProviderId;
  readonly label: string;
  readonly model: string;
  isConfigured(): boolean;
  generateJson(messages: LLMMessage[], temperature?: number): Promise<string>;
}

export interface ProviderStatus {
  activeProvider: AIProviderId;
  label: string;
  model: string;
  configured: boolean;
  geminiKeyPresent: boolean;
  ollamaBaseUrl: string;
}

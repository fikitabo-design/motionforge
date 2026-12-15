import {
  generateValidatedSceneSpec,
  type LLMMessage,
  type RetryResult,
} from '../../src/ai/retry';
import { getProvider } from './index';
import { ProviderConnectionError, type SceneAIProvider } from './types';

export interface ProviderGenerationResult {
  result: RetryResult;
  provider: SceneAIProvider;
  fallbackUsed: boolean;
}

export async function generateSceneWithProvider(
  initialProvider: SceneAIProvider,
  messages: LLMMessage[],
  temperature: number
): Promise<ProviderGenerationResult> {
  let provider = initialProvider;
  let fallbackUsed = false;
  const maxRetries = initialProvider.id === 'ollama' ? 1 : 2;

  const result = await generateValidatedSceneSpec(
    async (retryMessages) => {
      try {
        return await provider.generateJson(retryMessages, temperature);
      } catch (error) {
        if (
          provider.id !== 'ollama' ||
          !(error instanceof ProviderConnectionError) ||
          error.providerId !== provider.id
        ) {
          throw error;
        }

        provider = getProvider('mock');
        fallbackUsed = true;
        return provider.generateJson(retryMessages, temperature);
      }
    },
    messages,
    maxRetries
  );

  return { result, provider, fallbackUsed };
}

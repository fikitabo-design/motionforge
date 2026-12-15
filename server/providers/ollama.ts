import type { LLMMessage } from '../../src/ai/retry';
import { ProviderConnectionError, type SceneAIProvider } from './types';

export class OllamaProvider implements SceneAIProvider {
  readonly id = 'ollama' as const;
  readonly label = 'Ollama Lokal';

  get baseUrl(): string {
    return (process.env.OLLAMA_BASE_URL?.trim() || 'http://localhost:11434').replace(/\/+$/, '');
  }

  get model(): string {
    return process.env.OLLAMA_MODEL?.trim() || 'qwen2.5-coder:3b';
  }

  isConfigured(): boolean {
    return Boolean(this.baseUrl && this.model);
  }

  async generateJson(messages: LLMMessage[]): Promise<string> {
    let res: Response;
    try {
      res = await fetch(`${this.baseUrl}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: this.model,
          messages,
          format: 'json',
          stream: false,
          keep_alive: '10m',
          options: { temperature: 0.2, num_ctx: 4096, num_predict: 1536 },
        }),
      });
    } catch (error) {
      const detail = error instanceof Error ? error.message : 'kesalahan jaringan tidak diketahui';
      throw new ProviderConnectionError(
        this.id,
        `Ollama tidak dapat dijangkau di ${this.baseUrl}. Pastikan Ollama berjalan dan model "${this.model}" tersedia. Detail: ${detail}`
      );
    }

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(
        `Ollama menolak permintaan (HTTP ${res.status}). Periksa bahwa model "${this.model}" tersedia. ${errText.slice(0, 180)}`
      );
    }

    const data = (await res.json()) as { message?: { content?: string } };
    const text = data.message?.content;
    if (!text) {
      throw new Error('Ollama tidak mengembalikan konten JSON.');
    }
    return text;
  }
}

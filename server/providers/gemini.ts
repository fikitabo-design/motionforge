import type { LLMMessage } from '../../src/ai/retry';
import type { SceneAIProvider } from './types';

export class GeminiProvider implements SceneAIProvider {
  readonly id = 'gemini' as const;
  readonly label = 'Google Gemini API';

  get model(): string {
    return process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash';
  }

  private getApiKey(): string {
    return process.env.GEMINI_API_KEY?.trim() || '';
  }

  isConfigured(): boolean {
    return this.getApiKey().length > 0;
  }

  async generateJson(messages: LLMMessage[], temperature = 0.7): Promise<string> {
    const apiKey = this.getApiKey();
    if (!apiKey) {
      throw new Error('GEMINI_API_KEY belum diisi pada file .env di server.');
    }

    const systemMessage = messages.find((m) => m.role === 'system')?.content;
    const contents = messages
      .filter((m) => m.role !== 'system')
      .map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }],
      }));

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      this.model
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const body: Record<string, unknown> = {
      contents,
      generationConfig: {
        responseMimeType: 'application/json',
        temperature,
      },
    };

    if (systemMessage) {
      body.systemInstruction = {
        parts: [{ text: systemMessage }],
      };
    }

    let res: Response;
    try {
      res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
    } catch (error) {
      const detail = error instanceof Error ? error.message : 'kesalahan jaringan tidak diketahui';
      throw new Error(`Tidak dapat menghubungi Gemini API. Periksa koneksi internet. Detail: ${detail}`);
    }

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      if (res.status === 401 || res.status === 403) {
        throw new Error(`Gemini menolak API key (HTTP ${res.status}). Periksa GEMINI_API_KEY di file .env.`);
      }
      if (res.status === 429) {
        throw new Error('Kuota atau batas permintaan Gemini tercapai (HTTP 429). Tunggu sebentar lalu coba lagi.');
      }
      throw new Error(`Gemini API HTTP ${res.status}: ${errText.slice(0, 220)}`);
    }

    const data = (await res.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };

    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) {
      throw new Error('Gemini API tidak mengembalikan teks JSON.');
    }
    return text;
  }
}

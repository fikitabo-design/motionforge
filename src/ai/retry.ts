import { validateSceneSpec, type SceneSpec } from '../schema/sceneSpec';

export interface LLMMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export type LLMInvoker = (messages: LLMMessage[]) => Promise<string>;

export interface RetrySuccess {
  ok: true;
  spec: SceneSpec;
  attempts: number;
}

export interface RetryFailure {
  ok: false;
  error: string;
  attempts: number;
  rawErrors: string[];
}

export type RetryResult = RetrySuccess | RetryFailure;

const DANGEROUS_PATTERNS: RegExp[] = [
  /<\s*script\b/i,
  /javascript\s*:/i,
  /\bon(?:error|load|click|mouseover)\s*=/i,
  /\beval\s*\(/i,
  /\bnew\s+Function\s*\(/i,
];

/**
 * Membersihkan pembungkus markdown code fence bila model mengembalikan ```json ... ```
 */
export function extractJsonString(raw: string): string {
  const trimmed = raw.trim();
  const fenceMatch = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  if (fenceMatch && fenceMatch[1]) {
    return fenceMatch[1].trim();
  }

  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}

/**
 * Memeriksa seluruh string dalam payload JSON agar bebas dari skrip berbahaya.
 */
export function findDangerousContent(value: unknown, path = 'root'): string | null {
  if (typeof value === 'string') {
    for (const pattern of DANGEROUS_PATTERNS) {
      if (pattern.test(value)) {
        return `${path}: terdeteksi konten berbahaya yang tidak diizinkan`;
      }
    }
    return null;
  }

  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) {
      const hit = findDangerousContent(value[i], `${path}[${i}]`);
      if (hit) return hit;
    }
    return null;
  }

  if (value && typeof value === 'object') {
    for (const [key, val] of Object.entries(value)) {
      const hit = findDangerousContent(val, `${path}.${key}`);
      if (hit) return hit;
    }
  }

  return null;
}

/**
 * Memanggil LLM dengan validasi Zod + sanitasi keamanan + auto-retry maksimal 2x.
 */
export async function generateValidatedSceneSpec(
  invokeLLM: LLMInvoker,
  initialMessages: LLMMessage[],
  maxRetries = 2
): Promise<RetryResult> {
  const history: LLMMessage[] = [...initialMessages];
  const rawErrors: string[] = [];
  const totalAttempts = 1 + Math.max(0, maxRetries);

  for (let attempt = 1; attempt <= totalAttempts; attempt++) {
    let rawResponse = '';
    try {
      rawResponse = await invokeLLM(history);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menghubungi layanan AI';
      rawErrors.push(`Percobaan ${attempt}: ${msg}`);
      if (attempt === totalAttempts) {
        return {
          ok: false,
          error: `Layanan AI gagal merespons setelah ${attempt} percobaan: ${msg}`,
          attempts: attempt,
          rawErrors,
        };
      }
      continue;
    }

    const jsonText = extractJsonString(rawResponse);
    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(jsonText);
    } catch (parseErr) {
      const parseMsg = parseErr instanceof Error ? parseErr.message : 'JSON syntax error';
      rawErrors.push(`Percobaan ${attempt}: JSON tidak valid (${parseMsg})`);
      if (attempt < totalAttempts) {
        history.push({ role: 'assistant', content: rawResponse });
        history.push({
          role: 'user',
          content: `Respons sebelumnya bukan JSON valid (${parseMsg}). Keluarkan HANYA satu objek JSON SceneSpec yang valid tanpa teks tambahan atau markdown.`,
        });
        continue;
      }
      return {
        ok: false,
        error: 'AI mengembalikan format JSON yang tidak valid setelah beberapa percobaan. Coba sederhanakan prompt Anda.',
        attempts: attempt,
        rawErrors,
      };
    }

    const danger = findDangerousContent(parsedJson);
    if (danger) {
      rawErrors.push(`Percobaan ${attempt}: ${danger}`);
      if (attempt < totalAttempts) {
        history.push({ role: 'assistant', content: jsonText });
        history.push({
          role: 'user',
          content: `Validasi keamanan gagal (${danger}). Hapus semua kode/script dan keluarkan HANYA JSON SceneSpec murni.`,
        });
        continue;
      }
      return {
        ok: false,
        error: 'Keluaran AI ditolak oleh pemeriksaan keamanan.',
        attempts: attempt,
        rawErrors,
      };
    }

    const validated = validateSceneSpec(parsedJson);
    if (validated.success) {
      return {
        ok: true,
        spec: validated.data,
        attempts: attempt,
      };
    }

    rawErrors.push(`Percobaan ${attempt}: ${validated.formattedError}`);
    if (attempt < totalAttempts) {
      history.push({ role: 'assistant', content: jsonText });
      history.push({
        role: 'user',
        content: `JSON belum sesuai schema Zod. Perbaiki seluruh error berikut; jangan ulangi elemen yang invalid tanpa perubahan. Setiap type:"shape" wajib menyertakan shape:"rect" (atau circle/line/path), width angka, dan height angka. Kirim ulang HANYA objek JSON lengkap yang valid:\n${validated.errors.slice(0, 12).join('\n')}`,
      });
    }
  }

  return {
    ok: false,
    error: `Struktur Scene Spec dari AI belum memenuhi schema setelah ${totalAttempts} percobaan.`,
    attempts: totalAttempts,
    rawErrors,
  };
}

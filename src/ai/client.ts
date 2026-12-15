import { validateSceneSpec, type AspectRatio, type SceneSpec } from '../schema/sceneSpec';

export interface AIStatusResponse {
  ok: boolean;
  status: {
    activeProvider: 'gemini' | 'ollama' | 'mock';
    label: string;
    model: string;
    configured: boolean;
    geminiKeyPresent: boolean;
    ollamaBaseUrl: string;
  };
}

export interface BrandKitContext {
  brandName?: string;
  primaryColor?: string;
  secondaryColor?: string;
  defaultFont?: string;
}

export interface GeneratePayload {
  prompt: string;
  aspectRatio: AspectRatio;
  durationMs: number;
  fps: number;
  paletteColors: string[];
  fontFamily: string;
  useDemoMode?: boolean;
  brandKit?: BrandKitContext;
}

export interface GenerateSuccess {
  ok: true;
  spec: SceneSpec;
  meta: {
    provider: string;
    model: string;
    attempts: number;
    fallback?: { from: 'ollama'; to: 'mock' };
  };
}

export interface GenerateFailure {
  ok: false;
  code?: string;
  error: string;
  attempts?: number;
}

export interface VariationItem {
  id: string;
  label: string;
  spec: SceneSpec;
}

export interface VariationsResult {
  ok: true;
  variations: VariationItem[];
  meta: {
    provider: string;
    model: string;
    fallback?: { from: 'ollama'; to: 'mock' };
  };
}

export async function fetchAIStatus(): Promise<AIStatusResponse['status'] | null> {
  try {
    const res = await fetch('/api/health');
    if (!res.ok) return null;
    const data = (await res.json()) as AIStatusResponse;
    return data.ok ? data.status : null;
  } catch {
    return null;
  }
}

export async function generateSceneWithAI(
  payload: GeneratePayload
): Promise<GenerateSuccess | GenerateFailure> {
  try {
    const res = await fetch('/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const data = (await res.json().catch(() => null)) as
      | (GenerateSuccess & { spec: unknown })
      | GenerateFailure
      | null;

    if (!data) {
      return { ok: false, error: `Server mengembalikan respons kosong (HTTP ${res.status}).` };
    }

    if (!res.ok || !data.ok) {
      const fail = data as GenerateFailure;
      return {
        ok: false,
        code: fail.code,
        error: fail.error || `Gagal menghasilkan scene (HTTP ${res.status}).`,
        attempts: fail.attempts,
      };
    }

    const clientCheck = validateSceneSpec((data as GenerateSuccess).spec);
    if (!clientCheck.success) {
      return {
        ok: false,
        code: 'CLIENT_VALIDATION_FAILED',
        error: `Validasi klien mendeteksi struktur tidak valid: ${clientCheck.formattedError}`,
      };
    }

    return { ok: true, spec: clientCheck.data, meta: (data as GenerateSuccess).meta };
  } catch (err) {
    return {
      ok: false,
      code: 'NETWORK_ERROR',
      error:
        err instanceof Error
          ? `Tidak dapat terhubung ke backend MotionForge. Pastikan server API berjalan. Detail: ${err.message}`
          : 'Tidak dapat terhubung ke backend MotionForge. Pastikan server API berjalan.',
    };
  }
}

export async function generateVariationsWithAI(
  payload: GeneratePayload
): Promise<VariationsResult | GenerateFailure> {
  try {
    const res = await fetch('/api/variations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = (await res.json().catch(() => null)) as
      | { ok: true; variations: Array<{ id: string; label: string; spec: unknown }>; meta: { provider: string; model: string } }
      | GenerateFailure
      | null;

    if (!data) return { ok: false, error: `Respons kosong (HTTP ${res.status}).` };
    if (!res.ok || !data.ok) {
      const fail = data as GenerateFailure;
      return { ok: false, code: fail.code, error: fail.error || 'Gagal membuat variasi.' };
    }

    const validVariations: VariationItem[] = [];
    for (const v of data.variations) {
      const check = validateSceneSpec(v.spec);
      if (check.success) validVariations.push({ id: v.id, label: v.label, spec: check.data });
    }
    if (validVariations.length === 0) {
      return { ok: false, error: 'Tidak ada variasi valid yang dapat dimuat.' };
    }
    return { ok: true, variations: validVariations, meta: data.meta };
  } catch (err) {
    return {
      ok: false,
      code: 'NETWORK_ERROR',
      error:
        err instanceof Error
          ? `Tidak dapat terhubung ke backend MotionForge. Pastikan server API berjalan. Detail: ${err.message}`
          : 'Tidak dapat terhubung ke backend MotionForge. Pastikan server API berjalan.',
    };
  }
}

export async function refineSceneWithAI(payload: {
  currentSpec: SceneSpec;
  instruction: string;
  useDemoMode?: boolean;
  brandKit?: BrandKitContext;
}): Promise<GenerateSuccess | GenerateFailure> {
  try {
    const res = await fetch('/api/refine', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = (await res.json().catch(() => null)) as
      | (GenerateSuccess & { spec: unknown })
      | GenerateFailure
      | null;

    if (!data) return { ok: false, error: `Respons kosong (HTTP ${res.status}).` };
    if (!res.ok || !data.ok) {
      const fail = data as GenerateFailure;
      return { ok: false, code: fail.code, error: fail.error || 'Gagal memperbaiki scene.' };
    }

    const check = validateSceneSpec((data as GenerateSuccess).spec);
    if (!check.success) {
      return { ok: false, error: `Scene hasil perbaikan tidak valid: ${check.formattedError}` };
    }
    return { ok: true, spec: check.data, meta: (data as GenerateSuccess).meta };
  } catch (err) {
    return {
      ok: false,
      code: 'NETWORK_ERROR',
      error:
        err instanceof Error
          ? `Tidak dapat terhubung ke backend MotionForge. Pastikan server API berjalan. Detail: ${err.message}`
          : 'Tidak dapat terhubung ke backend MotionForge. Pastikan server API berjalan.',
    };
  }
}

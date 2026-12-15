import { describe, expect, it, vi } from 'vitest';
import { PRESET_LOWER_THIRD_CORPORATE } from '../presets/phase1Presets';
import { generateValidatedSceneSpec, type LLMInvoker } from './retry';

describe('AI Validation & Auto-Retry', () => {
  it('berhasil pada percobaan pertama bila JSON valid (termasuk markdown fence)', async () => {
    const invoker: LLMInvoker = vi.fn().mockResolvedValue(
      '```json\n' + JSON.stringify(PRESET_LOWER_THIRD_CORPORATE) + '\n```'
    );

    const res = await generateValidatedSceneSpec(invoker, [{ role: 'user', content: 'buat lower third' }]);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.attempts).toBe(1);
      expect(res.spec.meta.title).toBe(PRESET_LOWER_THIRD_CORPORATE.meta.title);
    }
    expect(invoker).toHaveBeenCalledTimes(1);
  });

  it('melakukan auto-retry dengan pesan error Zod saat percobaan awal invalid lalu sukses', async () => {
    const invalidJson = JSON.stringify({ version: '1.0', meta: { title: 'Rusak' }, elements: [] });
    const invoker: LLMInvoker = vi
      .fn()
      .mockResolvedValueOnce(invalidJson)
      .mockResolvedValueOnce(JSON.stringify(PRESET_LOWER_THIRD_CORPORATE));

    const res = await generateValidatedSceneSpec(invoker, [{ role: 'user', content: 'buat lower third' }], 2);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.attempts).toBe(2);
    }
    expect(invoker).toHaveBeenCalledTimes(2);
    const secondCallMessages = vi.mocked(invoker).mock.calls[1][0];
    expect(secondCallMessages.some((m) => m.content.includes('schema Zod'))).toBe(true);
  });

  it('berhenti setelah maksimal 2x retry (total 3 percobaan) dan tidak crash', async () => {
    const invoker: LLMInvoker = vi.fn().mockResolvedValue('{ bukan json valid');

    const res = await generateValidatedSceneSpec(invoker, [{ role: 'user', content: 'test' }], 2);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.attempts).toBe(3);
      expect(res.rawErrors).toHaveLength(3);
    }
    expect(invoker).toHaveBeenCalledTimes(3);
  });

  it('menolak payload berbahaya yang mengandung tag script atau javascript:', async () => {
    const poisoned = structuredClone(PRESET_LOWER_THIRD_CORPORATE);
    (poisoned.elements[2] as { text: string }).text = '<script>alert(1)</script>';
    const invoker: LLMInvoker = vi.fn().mockResolvedValue(JSON.stringify(poisoned));

    const res = await generateValidatedSceneSpec(invoker, [{ role: 'user', content: 'test' }], 2);
    expect(res.ok).toBe(false);
    expect(invoker).toHaveBeenCalledTimes(3);
  });
});

import { describe, expect, it } from 'vitest';
import { PHASE1_PRESETS, PRESET_GALLERY } from '../presets';
import { resizeSceneToAspectRatio, validateSceneSpec } from './sceneSpec';

const validSample = {
  version: '1.0',
  meta: {
    title: 'Sample Lower Third',
    description: 'Lower third korporat',
    category: 'Lower Third',
    aspectRatio: '16:9',
    tags: ['korporat'],
  },
  canvas: {
    width: 1280,
    height: 720,
    fps: 30,
    durationMs: 4000,
    background: { type: 'transparent' },
  },
  elements: [
    {
      id: 'bg-bar',
      name: 'Panel Latar',
      type: 'shape',
      shape: 'rect',
      x: 340,
      y: 590,
      width: 520,
      height: 88,
      style: { fill: '#0f172a', borderRadius: 12, opacity: 0.95 },
      animations: [
        { property: 'x', from: -300, to: 340, delayMs: 0, durationMs: 600, easing: 'power3.out' },
        { property: 'opacity', from: 0, to: 1, delayMs: 0, durationMs: 400, easing: 'power2.out' },
      ],
    },
    {
      id: 'title-text',
      name: 'Nama',
      type: 'text',
      text: 'Budi Santoso',
      x: 120,
      y: 576,
      anchorX: 0,
      anchorY: 0.5,
      style: {
        fill: '#ffffff',
        fontFamily: 'Plus Jakarta Sans',
        fontSize: 32,
        fontWeight: 700,
        textAlign: 'left',
      },
      animations: [
        { property: 'opacity', from: 0, to: 1, delayMs: 220, durationMs: 450, easing: 'power2.out' },
      ],
    },
  ],
  timeline: {
    sequence: [
      { trackId: 't1', elementId: 'bg-bar', startMs: 0, endMs: 600 },
      { trackId: 't2', elementId: 'title-text', startMs: 220, endMs: 670, overlapMs: 380 },
    ],
  },
  editableParams: [
    { id: 'p-nama', label: 'Nama', kind: 'text', target: 'element', elementId: 'title-text', path: 'text' },
  ],
};

describe('SceneSpec Schema Validator', () => {
  it('menerima SceneSpec valid dan mengisi nilai default', () => {
    const result = validateSceneSpec(validSample);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.canvas.fps).toBe(30);
      expect(result.data.elements).toHaveLength(2);
    }
  });

  it('menolak warna berbahaya atau invalid (XSS / skrip)', () => {
    const malicious = structuredClone(validSample);
    (malicious.elements[0].style as Record<string, unknown>).fill = 'javascript:alert(1)';
    const result = validateSceneSpec(malicious);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.formattedError).toContain('Format warna');
    }
  });

  it('menolak font dengan karakter injeksi', () => {
    const badFont = structuredClone(validSample);
    (badFont.elements[1].style as Record<string, unknown>).fontFamily = 'Inter; } body { display:none';
    const result = validateSceneSpec(badFont);
    expect(result.success).toBe(false);
  });

  it('menolak scene tanpa elemen', () => {
    const empty = { ...validSample, elements: [] };
    const result = validateSceneSpec(empty);
    expect(result.success).toBe(false);
  });

  it('mengubah rasio kanvas secara proporsional', () => {
    const parsed = validateSceneSpec(validSample);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      const square = resizeSceneToAspectRatio(parsed.data, '1:1');
      expect(square.meta.aspectRatio).toBe('1:1');
      expect(square.canvas.width).toBe(1080);
      expect(square.canvas.height).toBe(1080);
    }
  });

  it('memvalidasi seluruh preset Fase 1 dan 11 kategori galeri preset tanpa error', () => {
    expect(PHASE1_PRESETS).toHaveLength(3);
    expect(PRESET_GALLERY).toHaveLength(11);
    for (const preset of PRESET_GALLERY) {
      const res = validateSceneSpec(preset.spec);
      expect(res.success).toBe(true);
    }
  });
});

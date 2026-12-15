import { describe, expect, it } from 'vitest';
import { validateSceneSpec } from '../schema/sceneSpec';
import { createSceneTimeline, evaluateSceneAt } from './timeline';

const testSpecResult = validateSceneSpec({
  version: '1.0',
  meta: {
    title: 'Timeline Test Scene',
    description: 'Unit test timeline',
    category: 'Custom',
    aspectRatio: '16:9',
    tags: [],
  },
  canvas: {
    width: 1280,
    height: 720,
    fps: 30,
    durationMs: 2000,
    background: { type: 'solid', color: '#09090b' },
  },
  elements: [
    {
      id: 'box',
      name: 'Kotak',
      type: 'shape',
      shape: 'rect',
      x: 640,
      y: 360,
      width: 200,
      height: 100,
      style: { fill: '#3b82f6' },
      animations: [
        { property: 'opacity', from: 0, to: 1, delayMs: 200, durationMs: 400, easing: 'linear' },
        { property: 'opacity', from: 1, to: 0, delayMs: 1400, durationMs: 400, easing: 'linear' },
        { property: 'x', from: 100, to: 640, delayMs: 0, durationMs: 1000, easing: 'linear' },
      ],
    },
    {
      id: 'grp',
      name: 'Grup Stagger',
      type: 'group',
      x: 0,
      y: 0,
      animations: [{ property: 'opacity', from: 0, to: 1, delayMs: 0, durationMs: 500, staggerMs: 150, easing: 'linear' }],
      children: [
        {
          id: 'child-1',
          name: 'Anak 1',
          type: 'text',
          text: 'Satu',
          x: 200,
          y: 200,
          animations: [{ property: 'y', from: 250, to: 200, delayMs: 0, durationMs: 400, easing: 'linear' }],
        },
        {
          id: 'child-2',
          name: 'Anak 2',
          type: 'text',
          text: 'Dua',
          x: 200,
          y: 260,
          animations: [{ property: 'y', from: 310, to: 260, delayMs: 0, durationMs: 400, easing: 'linear' }],
        },
      ],
    },
  ],
});

if (!testSpecResult.success) {
  throw new Error('Test fixture invalid');
}
const testSpec = testSpecResult.data;

describe('GSAP Timeline Engine', () => {
  it('mengevaluasi properti from/to dan multiple tween pada properti sama secara deterministik', () => {
    const start = evaluateSceneAt(testSpec, 0);
    expect(start.get('box')?.opacity).toBeCloseTo(0, 2);
    expect(start.get('box')?.x).toBeCloseTo(100, 1);

    const mid = evaluateSceneAt(testSpec, 800);
    expect(mid.get('box')?.opacity).toBeCloseTo(1, 2);
    expect(mid.get('box')?.x).toBeCloseTo(532, 0);

    const end = evaluateSceneAt(testSpec, 1900);
    expect(end.get('box')?.opacity).toBeCloseTo(0, 2);
  });

  it('menerapkan stagger grup pada elemen anak', () => {
    const at200 = evaluateSceneAt(testSpec, 200);
    const c1y = at200.get('child-1')?.y ?? 0;
    const c2y = at200.get('child-2')?.y ?? 0;
    // child-1 sudah bergerak 50% (250 -> 225), child-2 baru 50ms (310 -> ~303.75)
    expect(c1y).toBeCloseTo(225, 1);
    expect(c2y).toBeGreaterThan(295);
  });

  it('mendukung seek bolak-balik menggunakan SceneTimelineController', () => {
    const ctrl = createSceneTimeline(testSpec);
    const s1 = ctrl.seek(1000);
    expect(s1.get('box')?.x).toBeCloseTo(640, 1);
    const s0 = ctrl.seek(0);
    expect(s0.get('box')?.x).toBeCloseTo(100, 1);
    ctrl.destroy();
  });
});

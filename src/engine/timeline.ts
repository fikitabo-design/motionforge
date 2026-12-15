import gsap from 'gsap';
import type { AnimationTrack, SceneElement, SceneSpec } from '../schema/sceneSpec';

export interface ComputedElementState {
  id: string;
  x: number;
  y: number;
  scale: number;
  scaleX: number;
  scaleY: number;
  rotation: number;
  opacity: number;
  width: number;
  height: number;
  blur: number;
  strokeDashoffset: number;
  counterValue: number;
  letterSpacing: number;
}

export interface SceneTimelineController {
  timeline: gsap.core.Timeline;
  states: Map<string, ComputedElementState>;
  durationMs: number;
  seek: (timeMs: number) => Map<string, ComputedElementState>;
  destroy: () => void;
}

function initStateForElement(el: SceneElement): ComputedElementState {
  return {
    id: el.id,
    x: el.x,
    y: el.y,
    scale: 1,
    scaleX: el.scaleX ?? 1,
    scaleY: el.scaleY ?? 1,
    rotation: el.rotation ?? 0,
    opacity: el.style?.opacity ?? 1,
    width: el.type === 'shape' || el.type === 'image' ? el.width : el.type === 'icon' ? el.size : 0,
    height: el.type === 'shape' || el.type === 'image' ? el.height : el.type === 'icon' ? el.size : 0,
    blur: el.style?.blur ?? 0,
    strokeDashoffset: 0,
    counterValue: el.type === 'text' && el.isCounter ? 0 : 0,
    letterSpacing: el.style?.letterSpacing ?? 0,
  };
}

function addElementTracks(
  tl: gsap.core.Timeline,
  el: SceneElement,
  states: Map<string, ComputedElementState>,
  sceneDurationMs: number,
  extraDelayMs = 0
): void {
  const state = initStateForElement(el);
  states.set(el.id, state);

  // Kelompokkan animasi per properti dan urutkan berdasarkan delayMs
  const byProperty = new Map<AnimationTrack['property'], AnimationTrack[]>();
  for (const track of el.animations) {
    const list = byProperty.get(track.property) ?? [];
    list.push(track);
    byProperty.set(track.property, list);
  }

  for (const [prop, tracks] of byProperty.entries()) {
    const sorted = [...tracks].sort((a, b) => a.delayMs - b.delayMs);
    sorted.forEach((track, idx) => {
      const startSec = Math.max(0, (track.delayMs + extraDelayMs) / 1000);
      const durSec = Math.max(0.016, track.durationMs / 1000);

      let repeat = 0;
      if (track.loop === true) {
        const remainingMs = Math.max(0, sceneDurationMs - (track.delayMs + extraDelayMs));
        repeat = Math.max(0, Math.floor(remainingMs / track.durationMs) - 1);
      } else if (typeof track.loop === 'number') {
        repeat = track.loop === -1 ? 20 : Math.max(0, track.loop);
      }

      tl.fromTo(
        state,
        { [prop]: track.from },
        {
          [prop]: track.to,
          duration: durSec,
          ease: track.easing,
          repeat,
          yoyo: Boolean(track.yoyo),
          immediateRender: idx === 0,
        },
        startSec
      );
    });
  }

  if (el.type === 'group') {
    const groupStagger = el.animations.find((a) => a.staggerMs && a.staggerMs > 0)?.staggerMs ?? 0;
    el.children.forEach((child, childIdx) => {
      addElementTracks(tl, child, states, sceneDurationMs, extraDelayMs + childIdx * groupStagger);
    });
  }
}

/**
 * Membangun GSAP Core Timeline deterministik untuk scrubbing dan pemutaran real-time.
 */
export function createSceneTimeline(spec: SceneSpec): SceneTimelineController {
  const tl = gsap.timeline({ paused: true });
  const states = new Map<string, ComputedElementState>();

  for (const el of spec.elements) {
    addElementTracks(tl, el, states, spec.canvas.durationMs, 0);
  }

  // Pastikan total durasi timeline minimal sepanjang canvas.durationMs
  const minDurationSec = spec.canvas.durationMs / 1000;
  if (tl.totalDuration() < minDurationSec) {
    tl.to({}, { duration: 0.001 }, minDurationSec);
  }

  // Inisialisasi posisi awal frame 0 secara sinkron
  tl.time(0);

  return {
    timeline: tl,
    states,
    durationMs: spec.canvas.durationMs,
    seek(timeMs: number) {
      const clampedMs = Math.max(0, Math.min(spec.canvas.durationMs, timeMs));
      tl.time(clampedMs / 1000);
      return states;
    },
    destroy() {
      tl.kill();
      states.clear();
    },
  };
}

/**
 * Helper deterministik sekali pakai untuk mengevaluasi state scene pada waktu tertentu (ms).
 */
export function evaluateSceneAt(spec: SceneSpec, timeMs: number): Map<string, ComputedElementState> {
  const controller = createSceneTimeline(spec);
  const snapshot = new Map<string, ComputedElementState>();
  const evaluated = controller.seek(timeMs);
  for (const [k, v] of evaluated.entries()) {
    snapshot.set(k, { ...v });
  }
  controller.destroy();
  return snapshot;
}

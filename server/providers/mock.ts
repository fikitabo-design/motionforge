import type { LLMMessage } from '../../src/ai/retry';
import {
  PRESET_KINETIC_TYPO,
  PRESET_LOGO_REVEAL_MINIMAL,
  PRESET_LOWER_THIRD_CORPORATE,
} from '../../src/presets/phase1Presets';
import {
  ASPECT_RATIO_DIMENSIONS,
  resizeSceneToAspectRatio,
  type AspectRatio,
  type SceneSpec,
} from '../../src/schema/sceneSpec';
import type { SceneAIProvider } from './types';

function extractField(content: string, label: string): string | undefined {
  const re = new RegExp(`^${label}:\\s*(.+)$`, 'mi');
  return re.exec(content)?.[1]?.trim();
}

function resolveColorTheme(promptLower: string): {
  bg1: string;
  bg2: string;
  accent: string;
  text: string;
  subText: string;
} {
  if (promptLower.includes('hijau') || promptLower.includes('green') || promptLower.includes('eco')) {
    return { bg1: '#022c22', bg2: '#064e3b', accent: '#10b981', text: '#ecfdf5', subText: '#6ee7b7' };
  }
  if (promptLower.includes('merah') || promptLower.includes('youtube') || promptLower.includes('subscribe')) {
    return { bg1: '#18181b', bg2: '#450a0a', accent: '#ef4444', text: '#ffffff', subText: '#fca5a5' };
  }
  if (promptLower.includes('emas') || promptLower.includes('gold') || promptLower.includes('amber')) {
    return { bg1: '#09090b', bg2: '#451a03', accent: '#f59e0b', text: '#fef3c7', subText: '#fcd34d' };
  }
  if (promptLower.includes('ungu') || promptLower.includes('purple')) {
    return { bg1: '#09090b', bg2: '#2e1065', accent: '#a855f7', text: '#f5f3ff', subText: '#d8b4fe' };
  }
  return { bg1: '#09090b', bg2: '#172554', accent: '#3b82f6', text: '#f8fafc', subText: '#93c5fd' };
}

/**
 * Provider Demo Offline untuk pengujian end-to-end sebelum GEMINI_API_KEY diisi.
 */
export class MockDemoProvider implements SceneAIProvider {
  readonly id = 'mock' as const;
  readonly label = 'Mode Demo Offline (Simulasi AI)';
  readonly model = 'motionforge-demo-v1';

  isConfigured(): boolean {
    return true;
  }

  async generateJson(messages: LLMMessage[]): Promise<string> {
    const lastUser = [...messages].reverse().find((m) => m.role === 'user')?.content ?? '';
    if (lastUser.includes('Instruksi Perbaikan:')) {
      return this.handleMockRefine(lastUser);
    }

    const promptLine = extractField(lastUser, 'Prompt') ?? lastUser;
    const promptText = promptLine.replace(/^"|"$/g, '').trim();
    const lower = promptText.toLowerCase();
    const styleVariant = extractField(lastUser, 'Variasi gaya') ?? '';

    const ratioRaw = extractField(lastUser, 'Rasio wajib') as AspectRatio | undefined;
    const ratio: AspectRatio =
      ratioRaw && ratioRaw in ASPECT_RATIO_DIMENSIONS
        ? ratioRaw
        : lower.includes('1:1')
          ? '1:1'
          : lower.includes('9:16')
            ? '9:16'
            : lower.includes('4:5')
              ? '4:5'
              : '16:9';

    const durRaw = Number(extractField(lastUser, 'Durasi wajib \\(ms\\)'));
    const secMatch = /(\d+(?:\.\d+)?)\s*(?:detik|dtk|s)\b/i.exec(lower);
    const durationMs =
      Number.isFinite(durRaw) && durRaw >= 500
        ? durRaw
        : secMatch
          ? Math.round(Number(secMatch[1]) * 1000)
          : 4000;

    const fpsRaw = Number(extractField(lastUser, 'FPS'));
    const fps = Number.isFinite(fpsRaw) && fpsRaw >= 12 ? fpsRaw : 30;
    const font = extractField(lastUser, 'Font utama pilihan') ?? 'Plus Jakarta Sans';
    const theme = resolveColorTheme(lower);
    const wantsTransparent = lower.includes('transparan') || lower.includes('alpha') || lower.includes('overlay');

    let spec: SceneSpec;

    if (lower.includes('counter') || lower.includes('angka') || lower.includes('statistik')) {
      const targetNumMatch = /(\d[\d.]*)\s*(?:\+|k|ribu|juta)?/i.exec(lower.replace(/\d+\s*detik/i, ''));
      const targetVal = targetNumMatch ? Number(targetNumMatch[1].replace(/\./g, '')) || 10000 : 10000;
      spec = {
        version: '1.0',
        meta: {
          title: 'Counter Statistik Animasi',
          description: promptText,
          category: 'Counter/Angka Animasi',
          aspectRatio: '16:9',
          tags: ['counter', 'statistik', 'demo'],
        },
        canvas: {
          width: 1280,
          height: 720,
          fps,
          durationMs,
          background: wantsTransparent
            ? { type: 'transparent' }
            : { type: 'gradient', angle: 135, stops: [{ offset: 0, color: theme.bg1 }, { offset: 1, color: theme.bg2 }] },
        },
        elements: [
          {
            id: 'cnt-card',
            name: 'Kartu Statistik',
            type: 'shape',
            shape: 'rect',
            x: 640,
            y: 360,
            width: 620,
            height: 280,
            rotation: 0,
            scaleX: 1,
            scaleY: 1,
            anchorX: 0.5,
            anchorY: 0.5,
            zIndex: 1,
            visible: true,
            style: {
              fill: '#0f172a',
              stroke: theme.accent,
              strokeWidth: 3,
              borderRadius: 28,
              opacity: 0.96,
              shadow: { color: 'rgba(0,0,0,0.55)', blur: 32, offsetX: 0, offsetY: 14 },
            },
            animations: [
              { property: 'scale', from: 0.8, to: 1, delayMs: 0, durationMs: 650, easing: 'back.out' },
              { property: 'opacity', from: 0, to: 0.96, delayMs: 0, durationMs: 350, easing: 'power2.out' },
            ],
          },
          {
            id: 'cnt-icon',
            name: 'Ikon Statistik',
            type: 'icon',
            iconName: lower.includes('roket') ? 'rocket' : 'trending-up',
            x: 640,
            y: 274,
            size: 54,
            rotation: 0,
            scaleX: 1,
            scaleY: 1,
            anchorX: 0.5,
            anchorY: 0.5,
            zIndex: 2,
            visible: true,
            style: { stroke: theme.accent, strokeWidth: 4 },
            animations: [
              { property: 'scale', from: 0, to: 1, delayMs: 220, durationMs: 600, easing: 'elastic.out' },
            ],
          },
          {
            id: 'cnt-number',
            name: 'Angka Counter',
            type: 'text',
            text: String(targetVal),
            isCounter: true,
            counterPrefix: '+',
            counterSuffix: '',
            counterDecimals: 0,
            x: 640,
            y: 368,
            rotation: 0,
            scaleX: 1,
            scaleY: 1,
            anchorX: 0.5,
            anchorY: 0.5,
            zIndex: 3,
            visible: true,
            style: {
              fill: theme.text,
              fontFamily: font,
              fontSize: 82,
              fontWeight: 800,
              textAlign: 'center',
            },
            animations: [
              {
                property: 'counterValue',
                from: 0,
                to: targetVal,
                delayMs: 320,
                durationMs: Math.max(800, durationMs - 1000),
                easing: 'expo.out',
              },
              { property: 'opacity', from: 0, to: 1, delayMs: 260, durationMs: 300, easing: 'power2.out' },
            ],
          },
          {
            id: 'cnt-label',
            name: 'Label Metrik',
            type: 'text',
            text: 'PENGGUNA AKTIF BULANAN',
            x: 640,
            y: 446,
            rotation: 0,
            scaleX: 1,
            scaleY: 1,
            anchorX: 0.5,
            anchorY: 0.5,
            zIndex: 3,
            visible: true,
            style: {
              fill: theme.subText,
              fontFamily: 'Inter',
              fontSize: 20,
              fontWeight: 600,
              letterSpacing: 3,
              textAlign: 'center',
            },
            animations: [
              { property: 'opacity', from: 0, to: 1, delayMs: 500, durationMs: 450, easing: 'power2.out' },
            ],
          },
        ],
        timeline: {
          sequence: [
            { trackId: 's1', elementId: 'cnt-card', startMs: 0, endMs: 650, label: 'Kartu Masuk' },
            { trackId: 's2', elementId: 'cnt-icon', startMs: 220, endMs: 820, overlapMs: 430, label: 'Ikon' },
            { trackId: 's3', elementId: 'cnt-number', startMs: 320, endMs: Math.max(1120, durationMs - 680), label: 'Counter Angka' },
          ],
        },
        editableParams: [
          { id: 'ep-label', label: 'Label Metrik', kind: 'text', target: 'element', elementId: 'cnt-label', path: 'text' },
          { id: 'ep-accent', label: 'Warna Aksen', kind: 'color', target: 'element', elementId: 'cnt-card', path: 'style.stroke' },
          { id: 'ep-font', label: 'Font Angka', kind: 'font', target: 'element', elementId: 'cnt-number', path: 'style.fontFamily' },
          { id: 'ep-dur', label: 'Durasi (ms)', kind: 'duration', target: 'canvas', path: 'durationMs', min: 1000, max: 15000, step: 500 },
        ],
      };
    } else if (lower.includes('subscribe') || lower.includes('cta') || lower.includes('tombol')) {
      spec = {
        version: '1.0',
        meta: {
          title: 'Tombol Subscribe & CTA Animasi',
          description: promptText,
          category: 'Subscribe/CTA Button',
          aspectRatio: '16:9',
          tags: ['subscribe', 'cta', 'youtube', 'tombol'],
        },
        canvas: {
          width: 1280,
          height: 720,
          fps,
          durationMs,
          background: wantsTransparent ? { type: 'transparent' } : { type: 'solid', color: '#09090b' },
        },
        elements: [
          {
            id: 'cta-pill',
            name: 'Tombol CTA',
            type: 'shape',
            shape: 'rect',
            x: 640,
            y: 540,
            width: 460,
            height: 92,
            rotation: 0,
            scaleX: 1,
            scaleY: 1,
            anchorX: 0.5,
            anchorY: 0.5,
            zIndex: 1,
            visible: true,
            style: {
              fill: '#dc2626',
              borderRadius: 999,
              shadow: { color: 'rgba(220, 38, 38, 0.45)', blur: 28, offsetX: 0, offsetY: 10 },
            },
            animations: [
              { property: 'scale', from: 0.2, to: 1, delayMs: 80, durationMs: 650, easing: 'back.out' },
              { property: 'opacity', from: 0, to: 1, delayMs: 80, durationMs: 260, easing: 'power2.out' },
              { property: 'scale', from: 1, to: 1.05, delayMs: 1200, durationMs: 320, easing: 'sine.inOut', yoyo: true, loop: 2 },
            ],
          },
          {
            id: 'cta-bell',
            name: 'Ikon Lonceng',
            type: 'icon',
            iconName: 'bell',
            x: 468,
            y: 540,
            size: 36,
            rotation: 0,
            scaleX: 1,
            scaleY: 1,
            anchorX: 0.5,
            anchorY: 0.5,
            zIndex: 2,
            visible: true,
            style: { stroke: '#ffffff', strokeWidth: 4 },
            animations: [
              { property: 'opacity', from: 0, to: 1, delayMs: 280, durationMs: 260, easing: 'power2.out' },
              { property: 'rotation', from: -20, to: 20, delayMs: 1100, durationMs: 200, easing: 'sine.inOut', yoyo: true, loop: 3 },
            ],
          },
          {
            id: 'cta-text',
            name: 'Teks Tombol',
            type: 'text',
            text: 'SUBSCRIBE SEKARANG',
            x: 676,
            y: 540,
            rotation: 0,
            scaleX: 1,
            scaleY: 1,
            anchorX: 0.5,
            anchorY: 0.5,
            zIndex: 2,
            visible: true,
            style: {
              fill: '#ffffff',
              fontFamily: font,
              fontSize: 28,
              fontWeight: 800,
              letterSpacing: 1.5,
              textAlign: 'center',
            },
            animations: [
              { property: 'opacity', from: 0, to: 1, delayMs: 320, durationMs: 350, easing: 'power2.out' },
            ],
          },
        ],
        timeline: {
          sequence: [
            { trackId: 'c1', elementId: 'cta-pill', startMs: 80, endMs: 730, label: 'Tombol Pop' },
            { trackId: 'c2', elementId: 'cta-bell', startMs: 280, endMs: 1700, label: 'Lonceng Goyang' },
          ],
        },
        editableParams: [
          { id: 'ep-cta-txt', label: 'Teks Tombol', kind: 'text', target: 'element', elementId: 'cta-text', path: 'text' },
          { id: 'ep-cta-col', label: 'Warna Tombol', kind: 'color', target: 'element', elementId: 'cta-pill', path: 'style.fill' },
          { id: 'ep-cta-font', label: 'Font Tombol', kind: 'font', target: 'element', elementId: 'cta-text', path: 'style.fontFamily' },
          { id: 'ep-cta-dur', label: 'Durasi (ms)', kind: 'duration', target: 'canvas', path: 'durationMs', min: 1000, max: 12000, step: 500 },
        ],
      };
    } else if (lower.includes('logo')) {
      spec = structuredClone(PRESET_LOGO_REVEAL_MINIMAL);
      spec.meta.description = promptText;
      spec.canvas.fps = fps;
      spec.canvas.durationMs = durationMs;
      if (wantsTransparent) spec.canvas.background = { type: 'transparent' };
    } else if (lower.includes('kinetic') || lower.includes('typo') || lower.includes('promo')) {
      spec = structuredClone(PRESET_KINETIC_TYPO);
      spec.meta.description = promptText;
      spec.canvas.fps = fps;
      spec.canvas.durationMs = durationMs;
      if (wantsTransparent) spec.canvas.background = { type: 'transparent' };
    } else {
      spec = structuredClone(PRESET_LOWER_THIRD_CORPORATE);
      spec.meta.description = promptText;
      spec.canvas.fps = fps;
      spec.canvas.durationMs = durationMs;
      if (!wantsTransparent && !lower.includes('lower third')) {
        spec.canvas.background = {
          type: 'gradient',
          angle: 135,
          stops: [{ offset: 0, color: theme.bg1 }, { offset: 1, color: theme.bg2 }],
        };
      }
    }

    const resized = resizeSceneToAspectRatio(spec, ratio);
    if (styleVariant.includes('1')) {
      resized.meta.title = `${resized.meta.title} • Minimalis`;
    } else if (styleVariant.includes('2')) {
      resized.meta.title = `${resized.meta.title} • Dinamis`;
      resized.elements.forEach((el) => {
        el.animations.forEach((a) => {
          a.easing = 'back.out';
        });
      });
    } else if (styleVariant.includes('3')) {
      resized.meta.title = `${resized.meta.title} • Kontras`;
      if (resized.canvas.background.type === 'gradient') {
        resized.canvas.background.stops = [
          { offset: 0, color: '#09090b' },
          { offset: 1, color: '#312e81' },
        ];
      }
      resized.elements.forEach((el) => {
        if (el.type === 'shape' && el.style.fill && el.style.fill !== 'none') {
          el.style.stroke = '#f59e0b';
          el.style.strokeWidth = Math.max(2, el.style.strokeWidth ?? 2);
        }
      });
    }
    return JSON.stringify(resized);
  }

  private handleMockRefine(userContent: string): string {
    const instrMatch = /Instruksi Perbaikan:\s*"?([^\n"]+)"?/i.exec(userContent);
    const jsonMatch = /Scene Spec saat ini:\s*(\{[\s\S]*\})/i.exec(userContent);
    const instruction = (instrMatch?.[1] ?? '').toLowerCase();
    const current = jsonMatch ? (JSON.parse(jsonMatch[1]) as SceneSpec) : structuredClone(PRESET_LOWER_THIRD_CORPORATE);

    const speedFactor = instruction.includes('lebih cepat') || instruction.includes('cepat')
      ? 0.65
      : instruction.includes('lebih lambat') || instruction.includes('lambat') || instruction.includes('halus')
        ? 1.4
        : 1;

    if (speedFactor !== 1) {
      current.canvas.durationMs = Math.max(800, Math.min(30000, Math.round(current.canvas.durationMs * speedFactor)));
      current.elements.forEach((el) => {
        el.animations.forEach((a) => {
          a.delayMs = Math.round(a.delayMs * speedFactor);
          a.durationMs = Math.max(80, Math.round(a.durationMs * speedFactor));
        });
      });
    }

    if (instruction.includes('dramatis') || instruction.includes('bounce') || instruction.includes('membal')) {
      current.elements.forEach((el) => {
        el.animations.forEach((a) => {
          if (a.property === 'scale' || a.property === 'y' || a.property === 'x') {
            a.easing = 'back.out';
          }
        });
      });
    }

    if (instruction.includes('transparan')) {
      current.canvas.background = { type: 'transparent' };
    } else if (
      instruction.includes('hijau') ||
      instruction.includes('biru') ||
      instruction.includes('merah') ||
      instruction.includes('emas') ||
      instruction.includes('ungu')
    ) {
      const theme = resolveColorTheme(instruction);
      current.canvas.background = {
        type: 'gradient',
        angle: 135,
        stops: [
          { offset: 0, color: theme.bg1 },
          { offset: 1, color: theme.bg2 },
        ],
      };
      current.elements.forEach((el) => {
        if (el.type === 'shape' && el.style.stroke) el.style.stroke = theme.accent;
      });
    }

    current.meta.description = `${current.meta.description} (Diperbaiki: ${instrMatch?.[1] ?? 'revisi'})`.slice(0, 480);
    return JSON.stringify(current);
  }
}

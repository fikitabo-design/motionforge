import {
  Grid,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  SkipBack,
  SkipForward,
  Sparkles,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { preloadSceneFonts } from '../../engine/fonts';
import { preloadSceneImages, renderSceneFrame } from '../../engine/renderer';
import { createSceneTimeline, type SceneTimelineController } from '../../engine/timeline';
import {
  ASPECT_RATIOS,
  type AspectRatio,
  type SceneElement,
  type SceneSpec,
} from '../../schema/sceneSpec';

interface PreviewPlayerProps {
  scene: SceneSpec | null;
  onChangeAspectRatio: (ratio: AspectRatio) => void;
}

const SPEED_OPTIONS = [0.25, 0.5, 1, 1.5, 2] as const;

function collectFonts(elements: SceneElement[]): string[] {
  const fonts: string[] = [];
  for (const el of elements) {
    if (el.style?.fontFamily) fonts.push(el.style.fontFamily);
    if (el.type === 'group') fonts.push(...collectFonts(el.children));
  }
  return fonts;
}

function formatTime(ms: number): string {
  const totalSec = Math.max(0, ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = (totalSec % 60).toFixed(2).padStart(5, '0');
  return `${String(mins).padStart(2, '0')}:${secs}`;
}

export function PreviewPlayer({ scene, onChangeAspectRatio }: PreviewPlayerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const controllerRef = useRef<SceneTimelineController | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastFrameTsRef = useRef<number | null>(null);
  const currentTimeRef = useRef<number>(0);

  const [isPlaying, setIsPlaying] = useState(true);
  const [loop, setLoop] = useState(true);
  const [speed, setSpeed] = useState<number>(1);
  const [checkerboard, setCheckerboard] = useState(true);
  const [currentTimeMs, setCurrentTimeMs] = useState(0);
  const [isPreparingAssets, setIsPreparingAssets] = useState(false);

  const drawAt = useCallback(
    (timeMs: number) => {
      const canvas = canvasRef.current;
      const ctrl = controllerRef.current;
      if (!canvas || !ctrl || !scene) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const states = ctrl.seek(timeMs);
      renderSceneFrame(ctx, scene, states);
    },
    [scene]
  );

  // Bangun ulang timeline saat scene berubah & preload font/gambar
  useEffect(() => {
    if (!scene) {
      controllerRef.current?.destroy();
      controllerRef.current = null;
      return;
    }

    let cancelled = false;
    setIsPreparingAssets(true);

    const ctrl = createSceneTimeline(scene);
    controllerRef.current?.destroy();
    controllerRef.current = ctrl;
    currentTimeRef.current = 0;
    setCurrentTimeMs(0);

    Promise.all([preloadSceneFonts(collectFonts(scene.elements)), preloadSceneImages(scene)]).finally(
      () => {
        if (!cancelled) {
          setIsPreparingAssets(false);
          drawAt(currentTimeRef.current);
        }
      }
    );

    drawAt(0);

    return () => {
      cancelled = true;
      ctrl.destroy();
      if (controllerRef.current === ctrl) {
        controllerRef.current = null;
      }
    };
  }, [scene, drawAt]);

  // Loop pemutaran berbasis requestAnimationFrame
  useEffect(() => {
    if (!scene || !isPlaying) {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      lastFrameTsRef.current = null;
      return;
    }

    const tick = (now: number) => {
      if (lastFrameTsRef.current === null) {
        lastFrameTsRef.current = now;
      }
      const deltaMs = (now - lastFrameTsRef.current) * speed;
      lastFrameTsRef.current = now;

      let nextTime = currentTimeRef.current + deltaMs;
      if (nextTime >= scene.canvas.durationMs) {
        if (loop) {
          nextTime = nextTime % scene.canvas.durationMs;
        } else {
          nextTime = scene.canvas.durationMs;
          setIsPlaying(false);
        }
      }

      currentTimeRef.current = nextTime;
      setCurrentTimeMs(nextTime);
      drawAt(nextTime);

      if (nextTime < scene.canvas.durationMs || loop) {
        rafRef.current = requestAnimationFrame(tick);
      }
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      lastFrameTsRef.current = null;
    };
  }, [scene, isPlaying, loop, speed, drawAt]);

  const handleScrub = useCallback(
    (nextMs: number) => {
      if (!scene) return;
      const clamped = Math.max(0, Math.min(scene.canvas.durationMs, nextMs));
      currentTimeRef.current = clamped;
      setCurrentTimeMs(clamped);
      drawAt(clamped);
    },
    [scene, drawAt]
  );

  const stepFrame = useCallback(
    (direction: -1 | 1) => {
      if (!scene) return;
      setIsPlaying(false);
      const stepMs = 1000 / scene.canvas.fps;
      handleScrub(currentTimeRef.current + direction * stepMs);
    },
    [scene, handleScrub]
  );

  // Navigasi keyboard (Spasi untuk play/pause, Panah kiri/kanan untuk frame step)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (!scene) return;

      if (e.code === 'Space') {
        e.preventDefault();
        setIsPlaying((prev) => !prev);
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        stepFrame(-1);
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        stepFrame(1);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [scene, stepFrame]);

  if (!scene) {
    return (
      <main className="flex h-full flex-col items-center justify-center bg-zinc-900/40 p-8 text-center">
        <div className="max-w-md rounded-2xl border border-dashed border-zinc-800 bg-zinc-950/70 p-8">
          <Sparkles className="mx-auto h-10 w-10 text-indigo-400" aria-hidden="true" />
          <h2 className="mt-4 text-lg font-semibold text-zinc-100">Belum Ada Scene Aktif</h2>
          <p className="mt-2 text-sm text-zinc-400">
            Pilih salah satu preset di panel kiri atau ketik prompt untuk mulai mempratinjau animasi secara real-time.
          </p>
        </div>
      </main>
    );
  }

  return (
    <main aria-label="Area Preview dan Timeline" className="flex h-full flex-col bg-zinc-900/40">
      {/* Toolbar atas preview */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800/80 bg-zinc-950/60 px-4 py-2.5">
        <div className="flex items-center gap-1.5" role="group" aria-label="Pilihan Rasio Kanvas">
          <span className="mr-1 text-xs text-zinc-400">Rasio:</span>
          {ASPECT_RATIOS.map((ratio) => {
            const active = scene.meta.aspectRatio === ratio;
            return (
              <button
                key={ratio}
                type="button"
                onClick={() => onChangeAspectRatio(ratio)}
                aria-pressed={active}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                  active
                    ? 'bg-indigo-600 text-white'
                    : 'bg-zinc-900 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200'
                }`}
              >
                {ratio}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          {isPreparingAssets && (
            <span className="text-[11px] text-indigo-300">Memuat font & aset...</span>
          )}
          <button
            type="button"
            onClick={() => setCheckerboard((v) => !v)}
            aria-pressed={checkerboard}
            aria-label="Toggle latar checkerboard transparan"
            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition ${
              checkerboard
                ? 'border-indigo-500/40 bg-indigo-500/10 text-indigo-300'
                : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Grid className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Transparan</span>
          </button>
        </div>
      </div>

      {/* Stage Canvas */}
      <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden p-6">
        <div
          className={`relative flex max-h-full max-w-full items-center justify-center overflow-hidden rounded-xl border border-zinc-800 shadow-2xl ${
            checkerboard ? 'checkerboard-bg' : 'bg-black'
          }`}
          style={{
            aspectRatio: `${scene.canvas.width} / ${scene.canvas.height}`,
            width: scene.canvas.width >= scene.canvas.height ? 'min(100%, 860px)' : 'auto',
            height: scene.canvas.height > scene.canvas.width ? 'min(100%, 540px)' : 'auto',
          }}
        >
          <canvas
            ref={canvasRef}
            width={scene.canvas.width}
            height={scene.canvas.height}
            aria-label={`Kanvas animasi ${scene.meta.title}`}
            className="h-full w-full object-contain"
          />
        </div>
      </div>

      {/* Kontrol Player & Scrub Timeline */}
      <div className="border-t border-zinc-800/80 bg-zinc-950/90 px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                handleScrub(0);
              }}
              aria-label="Kembali ke awal"
              className="rounded-lg p-2 text-zinc-400 transition hover:bg-zinc-800 hover:text-zinc-100"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => stepFrame(-1)}
              aria-label="Mundur 1 frame"
              className="rounded-lg p-2 text-zinc-400 transition hover:bg-zinc-800 hover:text-zinc-100"
            >
              <SkipBack className="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => {
                if (!isPlaying && currentTimeRef.current >= scene.canvas.durationMs) {
                  handleScrub(0);
                }
                setIsPlaying((p) => !p);
              }}
              aria-label={isPlaying ? 'Jeda animasi' : 'Putar animasi'}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-indigo-600 text-white shadow-md shadow-indigo-600/30 transition hover:bg-indigo-500"
            >
              {isPlaying ? (
                <Pause className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Play className="ml-0.5 h-4 w-4" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={() => stepFrame(1)}
              aria-label="Maju 1 frame"
              className="rounded-lg p-2 text-zinc-400 transition hover:bg-zinc-800 hover:text-zinc-100"
            >
              <SkipForward className="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => setLoop((v) => !v)}
              aria-pressed={loop}
              aria-label="Ulangi animasi (Loop)"
              className={`rounded-lg p-2 transition ${
                loop ? 'bg-indigo-500/15 text-indigo-300' : 'text-zinc-500 hover:bg-zinc-800 hover:text-zinc-200'
              }`}
            >
              <Repeat className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="font-mono text-xs text-zinc-300">
            <span className="text-zinc-100">{formatTime(currentTimeMs)}</span>
            <span className="mx-1 text-zinc-600">/</span>
            <span className="text-zinc-400">{formatTime(scene.canvas.durationMs)}</span>
          </div>

          <div className="flex items-center gap-1" role="group" aria-label="Kecepatan Putar">
            {SPEED_OPTIONS.map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => setSpeed(opt)}
                className={`rounded-md px-2 py-1 text-[11px] font-medium transition ${
                  speed === opt
                    ? 'bg-zinc-800 text-indigo-300 ring-1 ring-indigo-500/40'
                    : 'text-zinc-500 hover:text-zinc-200'
                }`}
              >
                {opt}x
              </button>
            ))}
          </div>
        </div>

        {/* Scrubber */}
        <div className="mt-3">
          <input
            type="range"
            aria-label="Scrubber Timeline"
            min={0}
            max={scene.canvas.durationMs}
            step={Math.round(1000 / scene.canvas.fps)}
            value={Math.min(currentTimeMs, scene.canvas.durationMs)}
            onChange={(e) => {
              setIsPlaying(false);
              handleScrub(Number(e.target.value));
            }}
            className="h-2 w-full cursor-pointer accent-indigo-500"
          />
        </div>

        {/* Mini Timeline Track Visualization */}
        {scene.timeline.sequence.length > 0 && (
          <div className="mt-2.5 space-y-1">
            {scene.timeline.sequence.slice(0, 4).map((item) => {
              const leftPct = Math.min(100, (item.startMs / scene.canvas.durationMs) * 100);
              const widthPct = Math.max(
                4,
                Math.min(100 - leftPct, ((item.endMs - item.startMs) / scene.canvas.durationMs) * 100)
              );
              return (
                <div key={item.trackId} className="flex items-center gap-2 text-[10px] text-zinc-500">
                  <span className="w-24 truncate">{item.label ?? item.elementId}</span>
                  <div className="relative h-2 flex-1 overflow-hidden rounded-full bg-zinc-900">
                    <div
                      className="absolute top-0 h-full rounded-full bg-indigo-500/60"
                      style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}

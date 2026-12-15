import { BookmarkPlus, Download, Film, Palette, Save, Sparkles } from 'lucide-react';
import type { SceneSpec } from '../../schema/sceneSpec';
import type { BrandKitRecord } from '../../store/db';

interface TopBarProps {
  activeScene: SceneSpec | null;
  brandKit: BrandKitRecord;
  isExporting: boolean;
  onOpenBrandKit: () => void;
  onSaveProject: () => void;
  onSaveTemplate: () => void;
  onDownloadJson: () => void;
  onExportVideo: () => void;
}

export function TopBar({
  activeScene,
  brandKit,
  isExporting,
  onOpenBrandKit,
  onSaveProject,
  onSaveTemplate,
  onDownloadJson,
  onExportVideo,
}: TopBarProps) {
  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-zinc-800/80 bg-zinc-950/95 px-4 backdrop-blur">
      <div className="flex items-center gap-3">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-cyan-500 text-white shadow-sm shadow-indigo-500/30">
          <Film className="h-4 w-4" aria-hidden="true" />
        </div>
        <div className="flex items-baseline gap-2.5">
          <h1 className="text-base font-bold tracking-tight text-zinc-100">MotionForge</h1>
          <span className="hidden rounded-full border border-indigo-500/30 bg-indigo-500/10 px-2 py-0.5 text-[11px] font-medium text-indigo-300 sm:inline-block">
            Internal Studio • Gratis
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2">
        {activeScene && (
          <div className="hidden items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-900/70 px-3 py-1.5 text-xs text-zinc-300 xl:flex">
            <span className="max-w-[180px] truncate font-medium text-zinc-100">{activeScene.meta.title}</span>
            <span className="text-zinc-600">•</span>
            <span>
              {activeScene.canvas.width}×{activeScene.canvas.height}
            </span>
            <span className="text-zinc-600">•</span>
            <span>{activeScene.canvas.fps} fps</span>
            <span className="text-zinc-600">•</span>
            <span>{(activeScene.canvas.durationMs / 1000).toFixed(1)} dtk</span>
          </div>
        )}

        <button
          type="button"
          onClick={onOpenBrandKit}
          aria-label="Buka Brand Kit"
          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700/80 bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-zinc-600 hover:bg-zinc-800"
        >
          <span
            className="h-3 w-3 rounded-full border border-white/20"
            style={{ backgroundColor: brandKit.primaryColor }}
            aria-hidden="true"
          />
          <Palette className="h-3.5 w-3.5 text-indigo-400" aria-hidden="true" />
          <span className="hidden sm:inline">Brand Kit</span>
        </button>

        <button
          type="button"
          onClick={onSaveProject}
          disabled={!activeScene}
          aria-label="Simpan ke Riwayat Proyek"
          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700/80 bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-zinc-600 hover:bg-zinc-800 disabled:opacity-40"
        >
          <Save className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
          <span className="hidden md:inline">Simpan</span>
        </button>

        <button
          type="button"
          onClick={onSaveTemplate}
          disabled={!activeScene}
          aria-label="Jadikan Template Internal"
          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700/80 bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-zinc-600 hover:bg-zinc-800 disabled:opacity-40"
        >
          <BookmarkPlus className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
          <span className="hidden lg:inline">Jadikan Template</span>
        </button>

        <button
          type="button"
          onClick={onDownloadJson}
          disabled={!activeScene}
          aria-label="Unduh Scene Spec JSON"
          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700/80 bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-zinc-600 hover:bg-zinc-800 disabled:opacity-40"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">.json</span>
        </button>

        <button
          type="button"
          onClick={onExportVideo}
          disabled={!activeScene || isExporting}
          aria-label="Ekspor Video"
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{isExporting ? 'Mengekspor...' : 'Ekspor Video'}</span>
        </button>
      </div>
    </header>
  );
}

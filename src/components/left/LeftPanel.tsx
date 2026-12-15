import {
  AlertTriangle,
  Bookmark,
  Clock,
  Copy,
  Cpu,
  Download,
  FolderOpen,
  Loader2,
  RefreshCw,
  Shuffle,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  fetchAIStatus,
  generateSceneWithAI,
  generateVariationsWithAI,
  refineSceneWithAI,
  type AIStatusResponse,
  type VariationItem,
} from '../../ai/client';
import { POPULAR_GOOGLE_FONTS } from '../../engine/fonts';
import { PRESET_GALLERY, QUICK_PROMPT_EXAMPLES } from '../../presets';
import {
  ASPECT_RATIOS,
  PRESET_CATEGORIES,
  type AspectRatio,
  type SceneSpec,
} from '../../schema/sceneSpec';
import type { BrandKitRecord, ProjectRecord, TemplateRecord } from '../../store/db';

interface LeftPanelProps {
  activeScene: SceneSpec | null;
  activePresetId: string | null;
  brandKit: BrandKitRecord;
  projects: ProjectRecord[];
  templates: TemplateRecord[];
  onSelectPreset: (presetId: string, spec: SceneSpec) => void;
  onSceneGenerated: (spec: SceneSpec, infoMessage: string, promptUsed?: string) => void;
  onLoadProject: (project: ProjectRecord) => void;
  onDuplicateProject: (id: string) => void;
  onDeleteProject: (id: string) => void;
  onLoadTemplate: (tpl: TemplateRecord) => void;
  onDeleteTemplate: (id: string) => void;
  onExportBackup: () => void;
  onImportBackup: (file: File) => void;
  onNotice: (message: string) => void;
}

const QUICK_PALETTES = [
  { id: 'corporate-blue', name: 'Korporat Biru', colors: ['#0f172a', '#2563eb', '#38bdf8'] },
  { id: 'emerald-clean', name: 'Minimalis Hijau', colors: ['#022c22', '#10b981', '#a7f3d0'] },
  { id: 'amber-bold', name: 'Promo Kontras', colors: ['#1e1b4b', '#f59e0b', '#ffffff'] },
];

export function LeftPanel({
  activeScene,
  activePresetId,
  brandKit,
  projects,
  templates,
  onSelectPreset,
  onSceneGenerated,
  onLoadProject,
  onDuplicateProject,
  onDeleteProject,
  onLoadTemplate,
  onDeleteTemplate,
  onExportBackup,
  onImportBackup,
  onNotice,
}: LeftPanelProps) {
  const [tab, setTab] = useState<'create' | 'presets' | 'history'>('create');
  const [prompt, setPrompt] = useState('');
  const [refineText, setRefineText] = useState('');
  const [ratio, setRatio] = useState<AspectRatio>('16:9');
  const [durationSec, setDurationSec] = useState(4);
  const [fps, setFps] = useState(30);
  const [paletteId, setPaletteId] = useState(QUICK_PALETTES[0].id);
  const [font, setFont] = useState<string>(brandKit.defaultFont || 'Plus Jakarta Sans');
  const [presetCategory, setPresetCategory] = useState<string>('Semua');

  const [isGenerating, setIsGenerating] = useState(false);
  const [isVarying, setIsVarying] = useState(false);
  const [isRefining, setIsRefining] = useState(false);
  const [variations, setVariations] = useState<VariationItem[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [aiStatus, setAiStatus] = useState<AIStatusResponse['status'] | null>(null);
  const [useDemoMode, setUseDemoMode] = useState(false);

  useEffect(() => {
    void fetchAIStatus().then((status) => {
      setAiStatus(status);
      if (status) {
        setUseDemoMode(status.activeProvider === 'mock' || !status.configured);
      }
    });
  }, []);

  const buildPayload = (promptStr: string) => {
    const palette = QUICK_PALETTES.find((p) => p.id === paletteId) ?? QUICK_PALETTES[0];
    return {
      prompt: promptStr,
      aspectRatio: ratio,
      durationMs: Math.round(durationSec * 1000),
      fps,
      paletteColors: palette.colors,
      fontFamily: font,
      useDemoMode,
      brandKit: {
        brandName: brandKit.brandName,
        primaryColor: brandKit.primaryColor,
        secondaryColor: brandKit.secondaryColor,
        defaultFont: brandKit.defaultFont,
      },
    };
  };

  const handleGenerateClick = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const trimmed = prompt.trim();
    if (trimmed.length < 3) {
      setErrorMsg('Masukkan deskripsi animasi minimal 3 karakter atau pilih contoh prompt di bawah.');
      return;
    }

    setIsGenerating(true);
    try {
      const res = await generateSceneWithAI(buildPayload(trimmed));
      if (!res.ok) {
        setErrorMsg(res.error);
        if (res.code === 'MISSING_API_KEY') setUseDemoMode(true);
        return;
      }

      const providerLabel = res.meta.provider === 'mock' ? 'Mode Demo Offline' : res.meta.model;
      const fallbackNotice = res.meta.fallback
        ? ' Ollama tidak tersedia; otomatis memakai Mock Demo.'
        : '';
      onSceneGenerated(
        res.spec,
        `Animasi "${res.spec.meta.title}" berhasil dibuat (${providerLabel}, ${res.meta.attempts}x percobaan).${fallbackNotice}`,
        trimmed
      );
    } catch (error) {
      setErrorMsg(
        error instanceof Error
          ? `Gagal menghasilkan scene: ${error.message}`
          : 'Gagal menghasilkan scene karena kesalahan yang tidak diketahui.'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleVariationsClick = async () => {
    setErrorMsg(null);
    const trimmed = prompt.trim() || activeScene?.meta.description || activeScene?.meta.title || '';
    if (trimmed.length < 3) {
      setErrorMsg('Masukkan prompt terlebih dahulu untuk membuat 3 variasi.');
      return;
    }
    setIsVarying(true);
    const res = await generateVariationsWithAI(buildPayload(trimmed));
    setIsVarying(false);

    if (!res.ok) {
      setErrorMsg(res.error);
      if (res.code === 'MISSING_API_KEY') setUseDemoMode(true);
      return;
    }

    setVariations(res.variations);
    onSceneGenerated(
      res.variations[0].spec,
      `${res.variations.length} variasi alternatif berhasil dibuat.${res.meta.fallback ? ' Ollama tidak tersedia; otomatis memakai Mock Demo.' : ''} Klik kartu variasi untuk membandingkan.`,
      trimmed
    );
  };

  const handleRefineClick = async () => {
    setErrorMsg(null);
    if (!activeScene) {
      setErrorMsg('Pilih atau buat scene terlebih dahulu sebelum memperbaiki.');
      return;
    }
    const instr = refineText.trim();
    if (instr.length < 3) {
      setErrorMsg('Tulis instruksi perbaikan minimal 3 karakter (mis. "buat lebih cepat dan dramatis").');
      return;
    }

    setIsRefining(true);
    const res = await refineSceneWithAI({
      currentSpec: activeScene,
      instruction: instr,
      useDemoMode,
      brandKit: {
        brandName: brandKit.brandName,
        primaryColor: brandKit.primaryColor,
        secondaryColor: brandKit.secondaryColor,
        defaultFont: brandKit.defaultFont,
      },
    });
    setIsRefining(false);

    if (!res.ok) {
      setErrorMsg(res.error);
      return;
    }

    setRefineText('');
    onSceneGenerated(
      res.spec,
      `Scene diperbarui sesuai instruksi: "${instr}".${res.meta.fallback ? ' Ollama tidak tersedia; otomatis memakai Mock Demo.' : ''}`
    );
  };

  const applyQuickPrompt = (example: string) => {
    setPrompt(example);
    setErrorMsg(null);
    const lower = example.toLowerCase();
    if (lower.includes('1:1')) setRatio('1:1');
    else if (lower.includes('9:16')) setRatio('9:16');
    else if (lower.includes('4:5')) setRatio('4:5');
    else setRatio('16:9');

    const secMatch = /(\d+(?:\.\d+)?)\s*detik/i.exec(lower);
    if (secMatch) setDurationSec(Number(secMatch[1]) || 4);

    if (lower.includes('hijau')) setPaletteId('emerald-clean');
    else if (lower.includes('biru')) setPaletteId('corporate-blue');
    else if (lower.includes('promo')) setPaletteId('amber-bold');
  };

  const filteredPresets =
    presetCategory === 'Semua'
      ? PRESET_GALLERY
      : PRESET_GALLERY.filter((p) => p.spec.meta.category === presetCategory);

  const busy = isGenerating || isVarying || isRefining;

  return (
    <aside
      aria-label="Panel Prompt, Preset, dan Riwayat"
      className="flex h-full flex-col overflow-hidden border-r border-zinc-800/80 bg-zinc-950"
    >
      {/* Tabs Panel Kiri */}
      <div className="grid shrink-0 grid-cols-3 border-b border-zinc-800/80 p-1.5" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'create'}
          onClick={() => setTab('create')}
          className={`rounded-lg py-1.5 text-xs font-semibold transition ${
            tab === 'create' ? 'bg-zinc-800 text-zinc-100' : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          Buat (AI)
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'presets'}
          onClick={() => setTab('presets')}
          className={`rounded-lg py-1.5 text-xs font-semibold transition ${
            tab === 'presets' ? 'bg-zinc-800 text-zinc-100' : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          Preset ({PRESET_GALLERY.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'history'}
          onClick={() => setTab('history')}
          className={`rounded-lg py-1.5 text-xs font-semibold transition ${
            tab === 'history' ? 'bg-zinc-800 text-zinc-100' : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          Riwayat ({projects.length})
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        {tab === 'create' && (
          <div className="space-y-4">
            <form onSubmit={handleGenerateClick} className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="prompt-input" className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  Prompt Motion Graphic
                </label>
                <span
                  title={aiStatus ? `${aiStatus.label} (${aiStatus.model})` : 'Memeriksa backend AI'}
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                    aiStatus?.configured && !useDemoMode
                      ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                      : 'border-amber-500/30 bg-amber-500/10 text-amber-300'
                  }`}
                >
                  <Cpu className="h-2.5 w-2.5" aria-hidden="true" />
                  <span>
                    {useDemoMode
                      ? 'Demo Offline'
                      : aiStatus?.configured
                        ? aiStatus.activeProvider === 'ollama'
                          ? 'Ollama'
                          : aiStatus.activeProvider === 'mock'
                            ? 'Demo Offline'
                            : 'Gemini AI'
                        : 'API Offline'}
                  </span>
                </span>
              </div>

              <textarea
                id="prompt-input"
                rows={3}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                disabled={busy}
                placeholder='Contoh: "logo reveal minimalis warna hijau, 4 detik, 1:1"'
                className="w-full resize-none rounded-xl border border-zinc-800 bg-zinc-900/90 p-3 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:opacity-60"
              />

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label htmlFor="opt-ratio" className="mb-1 block text-[11px] text-zinc-400">
                    Rasio
                  </label>
                  <select
                    id="opt-ratio"
                    value={ratio}
                    onChange={(e) => setRatio(e.target.value as AspectRatio)}
                    className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-1.5 text-xs text-zinc-200 focus:border-indigo-500 focus:outline-none"
                  >
                    {ASPECT_RATIOS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="opt-dur" className="mb-1 block text-[11px] text-zinc-400">
                    Durasi (dtk)
                  </label>
                  <input
                    id="opt-dur"
                    type="number"
                    min={1}
                    max={30}
                    step={0.5}
                    value={durationSec}
                    onChange={(e) => setDurationSec(Number(e.target.value) || 4)}
                    className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-1.5 text-xs text-zinc-200 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="opt-fps" className="mb-1 block text-[11px] text-zinc-400">
                    FPS
                  </label>
                  <select
                    id="opt-fps"
                    value={fps}
                    onChange={(e) => setFps(Number(e.target.value))}
                    className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-1.5 text-xs text-zinc-200 focus:border-indigo-500 focus:outline-none"
                  >
                    <option value={24}>24 fps</option>
                    <option value={30}>30 fps</option>
                    <option value={60}>60 fps</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="opt-palette" className="mb-1 block text-[11px] text-zinc-400">
                    Palet Warna
                  </label>
                  <select
                    id="opt-palette"
                    value={paletteId}
                    onChange={(e) => setPaletteId(e.target.value)}
                    className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-1.5 text-xs text-zinc-200 focus:border-indigo-500 focus:outline-none"
                  >
                    {QUICK_PALETTES.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="opt-font" className="mb-1 block text-[11px] text-zinc-400">
                    Font Utama
                  </label>
                  <select
                    id="opt-font"
                    value={font}
                    onChange={(e) => setFont(e.target.value)}
                    className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-1.5 text-xs text-zinc-200 focus:border-indigo-500 focus:outline-none"
                  >
                    {POPULAR_GOOGLE_FONTS.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <label className="flex cursor-pointer items-center justify-between rounded-lg border border-zinc-800/80 bg-zinc-900/50 px-2.5 py-1.5 text-[11px] text-zinc-400">
                <span>Mode Demo Offline (tanpa API key)</span>
                <input
                  type="checkbox"
                  checked={useDemoMode}
                  onChange={(e) => {
                    setUseDemoMode(e.target.checked);
                    if (
                      !e.target.checked &&
                      aiStatus &&
                      (aiStatus.activeProvider === 'mock' || !aiStatus.configured)
                    ) {
                      onNotice(
                        'Gemini belum dikonfigurasi. Backend akan tetap memakai Mock Demo sampai provider AI dikonfigurasi.'
                      );
                    }
                  }}
                  className="h-3.5 w-3.5 accent-indigo-500"
                />
              </label>

              {errorMsg && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-rose-500/30 bg-rose-950/40 p-2.5 text-xs text-rose-200"
                >
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" aria-hidden="true" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div className="grid grid-cols-[1fr_auto] gap-2">
                <button
                  type="submit"
                  disabled={busy}
                  className="flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-3 py-2.5 text-xs font-semibold text-white shadow-lg shadow-indigo-600/20 transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isGenerating ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      <span>Membuat...</span>
                    </>
                  ) : (
                    <>
                      <Wand2 className="h-4 w-4" aria-hidden="true" />
                      <span>Generate</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleVariationsClick}
                  disabled={busy}
                  title="Buat 3 alternatif gaya dari prompt yang sama"
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2.5 text-xs font-semibold text-zinc-200 transition hover:border-indigo-500/60 hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isVarying ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Shuffle className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
                  )}
                  <span>Variasi</span>
                </button>
              </div>
            </form>

            {/* Daftar 3 Variasi jika tersedia */}
            {variations.length > 0 && (
              <div className="space-y-1.5 rounded-xl border border-cyan-500/30 bg-cyan-950/20 p-2.5">
                <p className="text-[11px] font-semibold text-cyan-300">
                  3 Alternatif Variasi (Klik untuk Preview)
                </p>
                <div className="grid grid-cols-1 gap-1.5">
                  {variations.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => onSceneGenerated(v.spec, `Memuat variasi: ${v.label}`)}
                      className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-900/90 px-2.5 py-1.5 text-left text-xs text-zinc-200 transition hover:border-cyan-500/60"
                    >
                      <span className="truncate font-medium">{v.label}</span>
                      <span className="ml-2 shrink-0 text-[10px] text-cyan-400">Pakai</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Prompt Lanjutan (Perbaiki) */}
            <div className="space-y-2 rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-3">
              <label htmlFor="refine-input" className="flex items-center gap-1.5 text-[11px] font-semibold text-zinc-300">
                <RefreshCw className="h-3 w-3 text-indigo-400" aria-hidden="true" />
                <span>Perbaiki Scene Aktif</span>
              </label>
              <div className="flex gap-1.5">
                <input
                  id="refine-input"
                  type="text"
                  value={refineText}
                  onChange={(e) => setRefineText(e.target.value)}
                  disabled={busy}
                  placeholder='mis. "buat lebih cepat dan dramatis"'
                  className="min-w-0 flex-1 rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-indigo-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleRefineClick}
                  disabled={busy || !activeScene}
                  className="shrink-0 rounded-lg bg-zinc-800 px-3 py-1.5 text-xs font-semibold text-zinc-100 transition hover:bg-indigo-600 disabled:opacity-50"
                >
                  {isRefining ? '...' : 'Perbaiki'}
                </button>
              </div>
            </div>

            {/* Contoh prompt cepat */}
            <div>
              <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                <Sparkles className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                <span>Contoh Prompt Cepat</span>
              </p>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_PROMPT_EXAMPLES.map((example) => (
                  <button
                    key={example}
                    type="button"
                    onClick={() => applyQuickPrompt(example)}
                    className="rounded-lg border border-zinc-800 bg-zinc-900/70 px-2.5 py-1.5 text-left text-[11px] leading-snug text-zinc-300 transition hover:border-indigo-500/50 hover:bg-zinc-900 hover:text-zinc-100"
                  >
                    {example}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === 'presets' && (
          <div className="space-y-3">
            <div>
              <label htmlFor="preset-cat-filter" className="mb-1 block text-[11px] text-zinc-400">
                Filter Kategori (11 Kategori)
              </label>
              <select
                id="preset-cat-filter"
                value={presetCategory}
                onChange={(e) => setPresetCategory(e.target.value)}
                className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-200 focus:border-indigo-500 focus:outline-none"
              >
                <option value="Semua">Semua Kategori ({PRESET_GALLERY.length})</option>
                {PRESET_CATEGORIES.filter((c) => c !== 'Custom').map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              {filteredPresets.map(({ id, spec }) => {
                const isSelected = activePresetId === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onSelectPreset(id, spec)}
                    className={`w-full rounded-xl border p-3 text-left transition ${
                      isSelected
                        ? 'border-indigo-500 bg-indigo-500/10 ring-1 ring-indigo-500/40'
                        : 'border-zinc-800/90 bg-zinc-900/50 hover:border-zinc-700 hover:bg-zinc-900'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-zinc-100">{spec.meta.title}</span>
                      <span className="shrink-0 rounded-md bg-zinc-800 px-1.5 py-0.5 text-[10px] font-medium text-zinc-300">
                        {spec.meta.aspectRatio}
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs text-zinc-400">{spec.meta.description}</p>
                    <div className="mt-2 flex items-center gap-2 text-[11px] text-zinc-500">
                      <span>{spec.meta.category}</span>
                      <span>•</span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" aria-hidden="true" />
                        {(spec.canvas.durationMs / 1000).toFixed(1)} dtk
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {tab === 'history' && (
          <div className="space-y-5">
            {/* Backup Impor/Ekspor */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onExportBackup}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-2 text-xs font-medium text-zinc-200 hover:border-zinc-700 hover:bg-zinc-800"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Ekspor Backup</span>
              </button>
              <label className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-2 text-xs font-medium text-zinc-200 hover:border-zinc-700 hover:bg-zinc-800">
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Impor Backup</span>
                <input
                  type="file"
                  accept="application/json,.json"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) onImportBackup(file);
                    e.target.value = '';
                  }}
                  className="sr-only"
                />
              </label>
            </div>

            {/* Riwayat Proyek */}
            <div>
              <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                <FolderOpen className="h-3.5 w-3.5 text-indigo-400" aria-hidden="true" />
                <span>Riwayat Proyek ({projects.length})</span>
              </p>
              {projects.length === 0 ? (
                <div className="rounded-xl border border-dashed border-zinc-800 p-4 text-center text-xs text-zinc-500">
                  Belum ada proyek tersimpan. Klik &quot;Simpan Proyek&quot; di atas atau generate scene baru.
                </div>
              ) : (
                <div className="space-y-2">
                  {projects.map((proj) => (
                    <div
                      key={proj.id}
                      className="rounded-xl border border-zinc-800/80 bg-zinc-900/60 p-2.5"
                    >
                      <button
                        type="button"
                        onClick={() => onLoadProject(proj)}
                        className="w-full text-left"
                      >
                        <p className="truncate text-xs font-semibold text-zinc-100 hover:text-indigo-300">
                          {proj.name}
                        </p>
                        <p className="mt-0.5 text-[10px] text-zinc-500">
                          {proj.spec.meta.aspectRatio} • {(proj.spec.canvas.durationMs / 1000).toFixed(1)} dtk •{' '}
                          {new Date(proj.updatedAt).toLocaleTimeString('id-ID', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </p>
                      </button>
                      <div className="mt-2 flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onLoadProject(proj)}
                          className="rounded bg-zinc-800 px-2 py-1 text-[10px] font-medium text-zinc-200 hover:bg-indigo-600"
                        >
                          Buka
                        </button>
                        <button
                          type="button"
                          onClick={() => onDuplicateProject(proj.id)}
                          aria-label={`Duplikat ${proj.name}`}
                          className="inline-flex items-center gap-1 rounded bg-zinc-800 px-2 py-1 text-[10px] text-zinc-300 hover:bg-zinc-700"
                        >
                          <Copy className="h-2.5 w-2.5" aria-hidden="true" />
                          <span>Duplikat</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteProject(proj.id)}
                          aria-label={`Hapus ${proj.name}`}
                          className="ml-auto inline-flex items-center gap-1 rounded bg-rose-500/10 px-2 py-1 text-[10px] text-rose-300 hover:bg-rose-500/20"
                        >
                          <Trash2 className="h-2.5 w-2.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Library Template Internal */}
            <div>
              <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                <Bookmark className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                <span>Template Internal ({templates.length})</span>
              </p>
              {templates.length === 0 ? (
                <div className="rounded-xl border border-dashed border-zinc-800 p-4 text-center text-xs text-zinc-500">
                  Belum ada template tersimpan. Gunakan tombol &quot;Jadikan Template&quot; di bilah atas.
                </div>
              ) : (
                <div className="space-y-2">
                  {templates.map((tpl) => (
                    <div
                      key={tpl.id}
                      className="flex items-center justify-between rounded-xl border border-zinc-800/80 bg-zinc-900/50 px-3 py-2"
                    >
                      <button
                        type="button"
                        onClick={() => onLoadTemplate(tpl)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <p className="truncate text-xs font-semibold text-zinc-100 hover:text-emerald-300">
                          {tpl.name}
                        </p>
                        <p className="text-[10px] text-zinc-500">{tpl.category}</p>
                      </button>
                      <div className="ml-2 flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onLoadTemplate(tpl)}
                          className="rounded bg-zinc-800 px-2 py-1 text-[10px] text-zinc-200 hover:bg-emerald-600"
                        >
                          Pakai
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteTemplate(tpl.id)}
                          aria-label={`Hapus template ${tpl.name}`}
                          className="rounded bg-rose-500/10 p-1 text-rose-300 hover:bg-rose-500/20"
                        >
                          <Trash2 className="h-3 w-3" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}

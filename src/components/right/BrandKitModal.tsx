import { ImagePlus, Palette, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { POPULAR_GOOGLE_FONTS } from '../../engine/fonts';
import { validateAndReadLogoFile } from '../../store/brandKitHelper';
import type { BrandKitRecord } from '../../store/db';

interface BrandKitModalProps {
  isOpen: boolean;
  brandKit: BrandKitRecord;
  onClose: () => void;
  onSave: (kit: BrandKitRecord, applyToCurrent: boolean) => void;
}

export function BrandKitModal({ isOpen, brandKit, onClose, onSave }: BrandKitModalProps) {
  const [draft, setDraft] = useState<BrandKitRecord>(brandKit);
  const [uploadError, setUploadError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setUploadError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await validateAndReadLogoFile(file);
      setDraft((prev) => ({ ...prev, logoDataUrl: dataUrl }));
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Upload logo gagal.');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Pengaturan Brand Kit"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-lg rounded-2xl border border-zinc-800 bg-zinc-950 p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
          <div className="flex items-center gap-2">
            <Palette className="h-5 w-5 text-indigo-400" aria-hidden="true" />
            <h2 className="text-base font-bold text-zinc-100">Brand Kit Internal</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal Brand Kit"
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <p className="mt-3 text-xs text-zinc-400">
          Brand Kit disimpan di browser (IndexedDB) dan otomatis digunakan sebagai konteks setiap kali AI membuat animasi baru.
        </p>

        <div className="mt-4 space-y-4">
          <div>
            <label htmlFor="bk-name" className="mb-1 block text-xs font-medium text-zinc-300">
              Nama Brand / Perusahaan
            </label>
            <input
              id="bk-name"
              type="text"
              value={draft.brandName}
              onChange={(e) => setDraft({ ...draft, brandName: e.target.value })}
              className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label htmlFor="bk-primary" className="mb-1 block text-xs font-medium text-zinc-300">
                Warna Utama
              </label>
              <div className="flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-900 p-1.5">
                <input
                  id="bk-primary"
                  type="color"
                  value={draft.primaryColor}
                  onChange={(e) => setDraft({ ...draft, primaryColor: e.target.value })}
                  className="h-7 w-8 cursor-pointer rounded bg-transparent"
                />
                <span className="font-mono text-[11px] text-zinc-300">{draft.primaryColor}</span>
              </div>
            </div>
            <div>
              <label htmlFor="bk-secondary" className="mb-1 block text-xs font-medium text-zinc-300">
                Warna Latar
              </label>
              <div className="flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-900 p-1.5">
                <input
                  id="bk-secondary"
                  type="color"
                  value={draft.secondaryColor}
                  onChange={(e) => setDraft({ ...draft, secondaryColor: e.target.value })}
                  className="h-7 w-8 cursor-pointer rounded bg-transparent"
                />
                <span className="font-mono text-[11px] text-zinc-300">{draft.secondaryColor}</span>
              </div>
            </div>
            <div>
              <label htmlFor="bk-accent" className="mb-1 block text-xs font-medium text-zinc-300">
                Warna Aksen
              </label>
              <div className="flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-900 p-1.5">
                <input
                  id="bk-accent"
                  type="color"
                  value={draft.accentColor}
                  onChange={(e) => setDraft({ ...draft, accentColor: e.target.value })}
                  className="h-7 w-8 cursor-pointer rounded bg-transparent"
                />
                <span className="font-mono text-[11px] text-zinc-300">{draft.accentColor}</span>
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="bk-font" className="mb-1 block text-xs font-medium text-zinc-300">
              Font Default Brand
            </label>
            <select
              id="bk-font"
              value={draft.defaultFont}
              onChange={(e) => setDraft({ ...draft, defaultFont: e.target.value })}
              className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 focus:border-indigo-500 focus:outline-none"
            >
              {POPULAR_GOOGLE_FONTS.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
          </div>

          <div>
            <span className="mb-1 block text-xs font-medium text-zinc-300">
              Logo Brand (PNG, JPEG, WebP, SVG • Maks 2 MB)
            </span>
            <div className="flex items-center gap-3 rounded-xl border border-dashed border-zinc-700 bg-zinc-900/50 p-3">
              {draft.logoDataUrl ? (
                <img
                  src={draft.logoDataUrl}
                  alt="Pratinjau logo brand"
                  className="h-14 w-14 rounded-lg border border-zinc-700 bg-zinc-950 object-contain p-1"
                />
              ) : (
                <div className="flex h-14 w-14 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-950 text-zinc-600">
                  <ImagePlus className="h-5 w-5" aria-hidden="true" />
                </div>
              )}
              <div className="flex flex-1 flex-wrap items-center gap-2">
                <label className="cursor-pointer rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-700">
                  Pilih File Logo
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    onChange={handleLogoUpload}
                    className="sr-only"
                  />
                </label>
                {draft.logoDataUrl && (
                  <button
                    type="button"
                    onClick={() => setDraft({ ...draft, logoDataUrl: undefined })}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-xs text-rose-300 hover:bg-rose-500/20"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Hapus Logo</span>
                  </button>
                )}
              </div>
            </div>
            {uploadError && <p className="mt-1.5 text-xs text-rose-400">{uploadError}</p>}
          </div>
        </div>

        <div className="mt-6 flex flex-wrap justify-end gap-2 border-t border-zinc-800 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-zinc-700 px-3.5 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-900"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={() => onSave(draft, false)}
            className="rounded-lg border border-indigo-500/40 bg-indigo-500/15 px-3.5 py-2 text-xs font-semibold text-indigo-200 hover:bg-indigo-500/25"
          >
            Simpan Brand Kit
          </button>
          <button
            type="button"
            onClick={() => onSave(draft, true)}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
          >
            Simpan & Terapkan ke Scene
          </button>
        </div>
      </div>
    </div>
  );
}

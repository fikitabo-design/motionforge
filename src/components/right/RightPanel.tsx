import { AlertTriangle, Check, Code2, Layers, Sliders } from 'lucide-react';
import { useEffect, useState } from 'react';
import { POPULAR_GOOGLE_FONTS } from '../../engine/fonts';
import {
  EASING_OPTIONS,
  validateSceneSpec,
  type EasingOption,
  type EditableParam,
  type SceneSpec,
} from '../../schema/sceneSpec';
import { applyEditableParam, readEditableParamValue } from '../../store/sceneMutations';

interface RightPanelProps {
  scene: SceneSpec | null;
  onUpdateParam: (param: EditableParam, value: string | number) => void;
  onReplaceScene: (nextSpec: SceneSpec) => void;
}

export function RightPanel({ scene, onUpdateParam, onReplaceScene }: RightPanelProps) {
  const [tab, setTab] = useState<'quick' | 'json'>('quick');
  const [selectedElementId, setSelectedElementId] = useState<string>('');
  const [jsonDraft, setJsonDraft] = useState('');
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [jsonSavedFlash, setJsonSavedFlash] = useState(false);

  useEffect(() => {
    if (!scene) {
      setJsonDraft('');
      setSelectedElementId('');
      return;
    }
    setJsonDraft(JSON.stringify(scene, null, 2));
    setJsonError(null);
    if (!scene.elements.some((e) => e.id === selectedElementId)) {
      setSelectedElementId(scene.elements[0]?.id ?? '');
    }
  }, [scene, selectedElementId]);

  if (!scene) {
    return (
      <aside
        aria-label="Panel Properti"
        className="flex h-full items-center justify-center border-l border-zinc-800/80 bg-zinc-950 p-6 text-center"
      >
        <p className="text-xs text-zinc-500">Pilih scene untuk melihat dan mengubah properti.</p>
      </aside>
    );
  }

  const selectedElement = scene.elements.find((e) => e.id === selectedElementId) ?? scene.elements[0];
  const primaryAnim = selectedElement?.animations[0];

  const handleApplyJson = () => {
    setJsonError(null);
    let parsed: unknown;
    try {
      parsed = JSON.parse(jsonDraft);
    } catch (err) {
      setJsonError(`Sintaks JSON tidak valid: ${err instanceof Error ? err.message : 'Parse error'}`);
      return;
    }

    const res = validateSceneSpec(parsed);
    if (!res.success) {
      setJsonError(`Validasi Schema Zod gagal: ${res.errors.slice(0, 3).join(' | ')}`);
      return;
    }

    onReplaceScene(res.data);
    setJsonSavedFlash(true);
    setTimeout(() => setJsonSavedFlash(false), 1800);
  };

  const handleElementAnimChange = (field: 'easing' | 'durationMs', value: string | number) => {
    if (!selectedElement || !primaryAnim) return;
    const virtualParam: EditableParam = {
      id: `anim-${selectedElement.id}-${field}`,
      label: field,
      kind: field === 'easing' ? 'easing' : 'duration',
      target: 'element',
      elementId: selectedElement.id,
      path: `animations.0.${field}`,
    };
    onReplaceScene(applyEditableParam(scene, virtualParam, value));
  };

  return (
    <aside
      aria-label="Panel Edit Cepat dan Editor JSON"
      className="flex h-full flex-col overflow-hidden border-l border-zinc-800/80 bg-zinc-950"
    >
      {/* Tab Header */}
      <div className="grid shrink-0 grid-cols-2 border-b border-zinc-800/80 p-1.5" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'quick'}
          onClick={() => setTab('quick')}
          className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition ${
            tab === 'quick' ? 'bg-zinc-800 text-zinc-100' : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          <Sliders className="h-3.5 w-3.5 text-indigo-400" aria-hidden="true" />
          <span>Edit Cepat</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'json'}
          onClick={() => {
            setJsonDraft(JSON.stringify(scene, null, 2));
            setJsonError(null);
            setTab('json');
          }}
          className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition ${
            tab === 'json' ? 'bg-zinc-800 text-zinc-100' : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          <Code2 className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
          <span>Editor JSON</span>
        </button>
      </div>

      {tab === 'quick' ? (
        <div className="flex-1 overflow-y-auto p-4">
          <div className="space-y-3.5">
            {scene.editableParams.length === 0 ? (
              <p className="rounded-lg border border-dashed border-zinc-800 p-3 text-xs text-zinc-500">
                Scene ini tidak memiliki parameter edit cepat terdaftar. Gunakan tab Editor JSON atau pilih elemen di bawah.
              </p>
            ) : (
              scene.editableParams.map((param) => {
                const currentVal = readEditableParamValue(scene, param);
                const inputId = `param-${param.id}`;

                if (param.kind === 'color') {
                  const colorStr =
                    typeof currentVal === 'string' && currentVal.startsWith('#') ? currentVal : '#3b82f6';
                  return (
                    <div key={param.id}>
                      <label htmlFor={inputId} className="mb-1 block text-xs font-medium text-zinc-300">
                        {param.label}
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          id={inputId}
                          type="color"
                          value={colorStr.slice(0, 7)}
                          onChange={(e) => onUpdateParam(param, e.target.value)}
                          className="h-8 w-10 cursor-pointer rounded border border-zinc-700 bg-zinc-900 p-0.5"
                        />
                        <input
                          type="text"
                          aria-label={`${param.label} kode warna`}
                          value={String(currentVal ?? '')}
                          onChange={(e) => onUpdateParam(param, e.target.value)}
                          className="flex-1 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 font-mono text-xs text-zinc-200 focus:border-indigo-500 focus:outline-none"
                        />
                      </div>
                    </div>
                  );
                }

                if (param.kind === 'font') {
                  return (
                    <div key={param.id}>
                      <label htmlFor={inputId} className="mb-1 block text-xs font-medium text-zinc-300">
                        {param.label}
                      </label>
                      <select
                        id={inputId}
                        value={String(currentVal ?? 'Inter')}
                        onChange={(e) => onUpdateParam(param, e.target.value)}
                        className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-200 focus:border-indigo-500 focus:outline-none"
                      >
                        {POPULAR_GOOGLE_FONTS.map((f) => (
                          <option key={f} value={f}>
                            {f}
                          </option>
                        ))}
                      </select>
                    </div>
                  );
                }

                if (param.kind === 'easing') {
                  return (
                    <div key={param.id}>
                      <label htmlFor={inputId} className="mb-1 block text-xs font-medium text-zinc-300">
                        {param.label}
                      </label>
                      <select
                        id={inputId}
                        value={String(currentVal ?? 'power2.out')}
                        onChange={(e) => onUpdateParam(param, e.target.value)}
                        className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-200 focus:border-indigo-500 focus:outline-none"
                      >
                        {EASING_OPTIONS.map((ease) => (
                          <option key={ease} value={ease}>
                            {ease}
                          </option>
                        ))}
                      </select>
                    </div>
                  );
                }

                if (param.kind === 'duration' || param.kind === 'number') {
                  return (
                    <div key={param.id}>
                      <label htmlFor={inputId} className="mb-1 block text-xs font-medium text-zinc-300">
                        {param.label}
                      </label>
                      <input
                        id={inputId}
                        type="number"
                        min={param.min ?? 500}
                        max={param.max ?? 30000}
                        step={param.step ?? 100}
                        value={Number(currentVal ?? 4000)}
                        onChange={(e) => onUpdateParam(param, Number(e.target.value))}
                        className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-200 focus:border-indigo-500 focus:outline-none"
                      />
                    </div>
                  );
                }

                return (
                  <div key={param.id}>
                    <label htmlFor={inputId} className="mb-1 block text-xs font-medium text-zinc-300">
                      {param.label}
                    </label>
                    <input
                      id={inputId}
                      type="text"
                      value={String(currentVal ?? '')}
                      onChange={(e) => onUpdateParam(param, e.target.value)}
                      className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-200 focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                );
              })
            )}
          </div>

          {/* Daftar Layer & Kontrol Easing Elemen */}
          <div className="mt-6 border-t border-zinc-800/80 pt-4">
            <div className="mb-2.5 flex items-center gap-2">
              <Layers className="h-4 w-4 text-zinc-400" aria-hidden="true" />
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
                Elemen & Easing ({scene.elements.length})
              </h3>
            </div>
            <ul className="space-y-1.5">
              {scene.elements.map((el) => {
                const isSelected = el.id === selectedElement?.id;
                return (
                  <li key={el.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedElementId(el.id)}
                      className={`flex w-full items-center justify-between rounded-lg border px-2.5 py-1.5 text-left text-xs transition ${
                        isSelected
                          ? 'border-indigo-500/60 bg-indigo-500/10 text-zinc-100'
                          : 'border-zinc-800/70 bg-zinc-900/50 text-zinc-300 hover:border-zinc-700'
                      }`}
                    >
                      <span className="truncate font-medium">{el.name}</span>
                      <span className="ml-2 shrink-0 rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] uppercase text-zinc-400">
                        {el.type}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>

            {selectedElement && primaryAnim && (
              <div className="mt-3 space-y-2 rounded-xl border border-zinc-800 bg-zinc-900/50 p-3">
                <p className="text-[11px] font-semibold text-zinc-300">
                  Animasi Utama: <span className="text-indigo-300">{selectedElement.name}</span>
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="el-easing" className="mb-1 block text-[10px] text-zinc-400">
                      Easing
                    </label>
                    <select
                      id="el-easing"
                      value={primaryAnim.easing}
                      onChange={(e) => handleElementAnimChange('easing', e.target.value as EasingOption)}
                      className="w-full rounded-md border border-zinc-800 bg-zinc-950 px-2 py-1 text-[11px] text-zinc-200 focus:border-indigo-500 focus:outline-none"
                    >
                      {EASING_OPTIONS.map((ease) => (
                        <option key={ease} value={ease}>
                          {ease}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="el-anim-dur" className="mb-1 block text-[10px] text-zinc-400">
                      Durasi Masuk (ms)
                    </label>
                    <input
                      id="el-anim-dur"
                      type="number"
                      min={50}
                      max={10000}
                      step={50}
                      value={primaryAnim.durationMs}
                      onChange={(e) => handleElementAnimChange('durationMs', Number(e.target.value))}
                      className="w-full rounded-md border border-zinc-800 bg-zinc-950 px-2 py-1 text-[11px] text-zinc-200 focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col p-4">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[11px] text-zinc-400">Scene Spec JSON (Read/Write)</span>
            <button
              type="button"
              onClick={() => {
                try {
                  setJsonDraft(JSON.stringify(JSON.parse(jsonDraft), null, 2));
                  setJsonError(null);
                } catch {
                  setJsonError('Tidak dapat memformat karena sintaks JSON belum valid.');
                }
              }}
              className="rounded border border-zinc-800 px-2 py-0.5 text-[10px] text-zinc-300 hover:bg-zinc-800"
            >
              Rapikan
            </button>
          </div>

          <textarea
            aria-label="Editor JSON Scene Spec"
            value={jsonDraft}
            onChange={(e) => setJsonDraft(e.target.value)}
            spellCheck={false}
            className="min-h-0 flex-1 resize-none rounded-xl border border-zinc-800 bg-zinc-900 p-3 font-mono text-[11px] leading-relaxed text-cyan-200 focus:border-indigo-500 focus:outline-none"
          />

          {jsonError && (
            <div
              role="alert"
              className="mt-2 flex items-start gap-1.5 rounded-lg border border-rose-500/30 bg-rose-950/40 p-2 text-[11px] text-rose-200"
            >
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" aria-hidden="true" />
              <span>{jsonError}</span>
            </div>
          )}

          <button
            type="button"
            onClick={handleApplyJson}
            className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-indigo-500"
          >
            {jsonSavedFlash ? (
              <>
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>JSON Diterapkan!</span>
              </>
            ) : (
              <span>Terapkan Perubahan JSON</span>
            )}
          </button>
        </div>
      )}
    </aside>
  );
}

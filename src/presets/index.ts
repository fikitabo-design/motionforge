import type { SceneSpec } from '../schema/sceneSpec';
import { ALL_11_PRESETS } from './allPresets';
import {
  PRESET_KINETIC_TYPO,
  PRESET_LOGO_REVEAL_MINIMAL,
  PRESET_LOWER_THIRD_CORPORATE,
} from './phase1Presets';

export interface PresetEntry {
  id: string;
  spec: SceneSpec;
}

export const PHASE1_PRESETS: PresetEntry[] = [
  { id: 'lower-third-corporate', spec: PRESET_LOWER_THIRD_CORPORATE },
  { id: 'logo-reveal-minimal', spec: PRESET_LOGO_REVEAL_MINIMAL },
  { id: 'kinetic-typo-promo', spec: PRESET_KINETIC_TYPO },
];

export const PRESET_GALLERY: PresetEntry[] = ALL_11_PRESETS;

export const QUICK_PROMPT_EXAMPLES = [
  'lower third nama + jabatan, gaya korporat biru, 5 detik',
  'logo reveal minimalis warna hijau, 4 detik, 1:1',
  'kinetic typography promo produk modern, kontras tinggi, 4.5 detik',
  'counter angka statistik 0 ke 10.000 dengan ikon roket, 4 detik',
  'subscribe & cta button animasi lonceng youtube, 3 detik, transparan',
] as const;

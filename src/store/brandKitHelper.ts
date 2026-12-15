import { validateSceneSpec, type SceneSpec } from '../schema/sceneSpec';
import type { BrandKitRecord } from './db';

const ALLOWED_IMAGE_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/svg+xml',
]);

const MAX_LOGO_BYTES = 2 * 1024 * 1024; // 2 MB

function sanitizeSvgString(svgRaw: string): string {
  return svgRaw
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject[\s\S]*?>[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript\s*:/gi, '');
}

/**
 * Memvalidasi tipe MIME, ukuran file (maks 2 MB), dan mensterilkan SVG sebelum menjadi data URI aman.
 */
export async function validateAndReadLogoFile(file: File): Promise<string> {
  if (!ALLOWED_IMAGE_MIMES.has(file.type)) {
    throw new Error('Format logo harus PNG, JPEG, WebP, atau SVG.');
  }
  if (file.size > MAX_LOGO_BYTES) {
    throw new Error('Ukuran file logo maksimal 2 MB.');
  }

  if (file.type === 'image/svg+xml') {
    const rawSvg = await file.text();
    const sanitized = sanitizeSvgString(rawSvg);
    const bytes = new TextEncoder().encode(sanitized);
    let binary = '';
    bytes.forEach((b) => {
      binary += String.fromCharCode(b);
    });
    return `data:image/svg+xml;base64,${btoa(binary)}`;
  }

  return await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Gagal membaca file gambar.'));
      }
    };
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.readAsDataURL(file);
  });
}

/**
 * Menerapkan font, warna, dan logo dari Brand Kit ke SceneSpec aktif.
 */
export function applyBrandKitToScene(spec: SceneSpec, kit: BrandKitRecord): SceneSpec {
  const next = structuredClone(spec);

  for (const el of next.elements) {
    if (el.type === 'text' && kit.defaultFont) {
      el.style = { ...el.style, fontFamily: kit.defaultFont };
    }
    if (el.type === 'shape' && el.style.stroke && el.style.stroke !== 'none') {
      el.style.stroke = kit.accentColor;
    }
  }

  if (kit.logoDataUrl) {
    const filtered = next.elements.filter((el) => el.id !== 'brandkit-logo');
    const logoSize = Math.round(Math.min(next.canvas.width, next.canvas.height) * 0.11);
    const margin = Math.round(next.canvas.width * 0.06);
    filtered.push({
      id: 'brandkit-logo',
      name: `Logo ${kit.brandName || 'Brand'}`,
      type: 'image',
      src: kit.logoDataUrl,
      x: next.canvas.width - margin - logoSize / 2,
      y: margin + logoSize / 2,
      width: logoSize,
      height: logoSize,
      fit: 'contain',
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      anchorX: 0.5,
      anchorY: 0.5,
      zIndex: 50,
      visible: true,
      style: { opacity: 0.95, borderRadius: 12 },
      animations: [
        { property: 'opacity', from: 0, to: 0.95, delayMs: 180, durationMs: 450, easing: 'power2.out' },
        { property: 'scale', from: 0.7, to: 1, delayMs: 180, durationMs: 550, easing: 'back.out' },
      ],
    });
    next.elements = filtered;
  }

  const check = validateSceneSpec(next);
  return check.success ? check.data : spec;
}

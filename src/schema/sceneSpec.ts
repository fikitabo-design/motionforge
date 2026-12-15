import { z } from 'zod';

export const ASPECT_RATIOS = ['16:9', '9:16', '1:1', '4:5'] as const;
export type AspectRatio = (typeof ASPECT_RATIOS)[number];

export const ASPECT_RATIO_DIMENSIONS: Record<AspectRatio, { width: number; height: number; label: string }> = {
  '16:9': { width: 1280, height: 720, label: '16:9 (Lanskap HD)' },
  '9:16': { width: 720, height: 1280, label: '9:16 (Vertikal / Story)' },
  '1:1': { width: 1080, height: 1080, label: '1:1 (Persegi)' },
  '4:5': { width: 864, height: 1080, label: '4:5 (Feed Sosial)' },
};

export const PRESET_CATEGORIES = [
  'Lower Third',
  'Logo Reveal',
  'Title/Intro',
  'Kinetic Typography',
  'Transisi',
  'Counter/Angka Animasi',
  'Callout/Highlight',
  'Animated Chart',
  'Social Media Post/Story',
  'Subscribe/CTA Button',
  'Background Loop',
  'Custom',
] as const;
export type PresetCategory = (typeof PRESET_CATEGORIES)[number];

export const EASING_OPTIONS = [
  'linear',
  'power1.in',
  'power1.out',
  'power1.inOut',
  'power2.in',
  'power2.out',
  'power2.inOut',
  'power3.in',
  'power3.out',
  'power3.inOut',
  'power4.in',
  'power4.out',
  'power4.inOut',
  'back.out',
  'back.inOut',
  'elastic.out',
  'expo.out',
  'expo.inOut',
  'sine.inOut',
] as const;
export type EasingOption = (typeof EASING_OPTIONS)[number];

export const ANIMATABLE_PROPERTIES = [
  'x',
  'y',
  'scale',
  'scaleX',
  'scaleY',
  'rotation',
  'opacity',
  'width',
  'height',
  'blur',
  'strokeDashoffset',
  'counterValue',
  'letterSpacing',
] as const;
export type AnimatableProperty = (typeof ANIMATABLE_PROPERTIES)[number];

const SafeColorSchema = z
  .string()
  .trim()
  .min(1)
  .max(64)
  .refine(
    (val) =>
      val === 'none' ||
      val === 'transparent' ||
      /^#[0-9a-fA-F]{3,8}$/.test(val) ||
      /^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(\s*,\s*(0|1|0?\.\d+))?\s*\)$/.test(val) ||
      /^hsla?\(\s*\d{1,3}\s*,\s*\d{1,3}%\s*,\s*\d{1,3}%(\s*,\s*(0|1|0?\.\d+))?\s*\)$/.test(val),
    { message: 'Format warna harus berupa hex (#RGB/#RRGGBB), rgb/rgba, hsl/hsla, transparent, atau none' }
  );

const SafeFontFamilySchema = z
  .string()
  .trim()
  .min(1)
  .max(80)
  .regex(/^[a-zA-Z0-9\s\-_]+$/, 'Nama font hanya boleh berisi huruf, angka, spasi, tanda hubung, atau garis bawah');

const SafeSvgPathSchema = z
  .string()
  .trim()
  .min(1)
  .max(8000)
  .regex(/^[MmLlHhVvCcSsQqTtAaZz0-9.,\s+-]+$/, 'Path SVG mengandung karakter tidak valid');

const SafeImageSrcSchema = z
  .string()
  .trim()
  .min(1)
  .max(4_000_000)
  .refine(
    (val) =>
      val.startsWith('data:image/png;base64,') ||
      val.startsWith('data:image/jpeg;base64,') ||
      val.startsWith('data:image/webp;base64,') ||
      val.startsWith('data:image/svg+xml;base64,') ||
      val.startsWith('blob:'),
    { message: 'Sumber gambar harus berupa data URI (PNG/JPEG/WebP/SVG base64) atau blob URL yang aman' }
  );

export const ShadowSchema = z.object({
  color: SafeColorSchema.default('rgba(0, 0, 0, 0.45)'),
  blur: z.number().min(0).max(120).default(16),
  offsetX: z.number().min(-200).max(200).default(0),
  offsetY: z.number().min(-200).max(200).default(6),
});

export const ElementStyleSchema = z.object({
  fill: SafeColorSchema.optional(),
  stroke: SafeColorSchema.optional(),
  strokeWidth: z.number().min(0).max(100).optional(),
  opacity: z.number().min(0).max(1).optional(),
  blur: z.number().min(0).max(100).optional(),
  shadow: ShadowSchema.optional(),
  borderRadius: z.number().min(0).max(9999).optional(),
  fontFamily: SafeFontFamilySchema.optional(),
  fontSize: z.number().min(6).max(600).optional(),
  fontWeight: z.union([z.number().int().min(100).max(900), z.enum(['normal', 'bold', '500', '600', '700', '800'])]).optional(),
  letterSpacing: z.number().min(-20).max(100).optional(),
  lineHeight: z.number().min(0.5).max(4).optional(),
  textAlign: z.enum(['left', 'center', 'right']).optional(),
});

export const AnimationTrackSchema = z.object({
  id: z.string().min(1).optional(),
  property: z.enum(ANIMATABLE_PROPERTIES),
  from: z.number().finite(),
  to: z.number().finite(),
  delayMs: z.number().min(0).max(60000).default(0),
  durationMs: z.number().min(16).max(60000),
  easing: z.enum(EASING_OPTIONS).default('power2.out'),
  staggerMs: z.number().min(0).max(5000).optional(),
  loop: z.union([z.boolean(), z.number().int().min(-1).max(100)]).optional(),
  yoyo: z.boolean().optional(),
});

const BaseElementSchema = z.object({
  id: z.string().trim().min(1).max(80),
  name: z.string().trim().min(1).max(120),
  x: z.number().finite().min(-4096).max(8192),
  y: z.number().finite().min(-4096).max(8192),
  rotation: z.number().finite().min(-3600).max(3600).default(0),
  scaleX: z.number().finite().min(0).max(20).default(1),
  scaleY: z.number().finite().min(0).max(20).default(1),
  anchorX: z.number().min(0).max(1).default(0.5),
  anchorY: z.number().min(0).max(1).default(0.5),
  zIndex: z.number().int().min(-1000).max(1000).default(0),
  visible: z.boolean().default(true),
  style: ElementStyleSchema.default({}),
  animations: z.array(AnimationTrackSchema).max(30).default([]),
});

export const TextElementSchema = BaseElementSchema.extend({
  type: z.literal('text'),
  text: z.string().max(500),
  maxWidth: z.number().min(10).max(4096).optional(),
  isCounter: z.boolean().optional(),
  counterPrefix: z.string().max(20).optional(),
  counterSuffix: z.string().max(20).optional(),
  counterDecimals: z.number().int().min(0).max(6).optional(),
});

export const ShapeElementSchema = BaseElementSchema.extend({
  type: z.literal('shape'),
  shape: z.enum(['rect', 'circle', 'line', 'path']),
  width: z.number().min(0).max(4096),
  height: z.number().min(0).max(4096),
  x2: z.number().finite().min(-4096).max(8192).optional(),
  y2: z.number().finite().min(-4096).max(8192).optional(),
  pathData: SafeSvgPathSchema.optional(),
  dashArray: z.array(z.number().min(0).max(1000)).max(20).optional(),
});

export const IconElementSchema = BaseElementSchema.extend({
  type: z.literal('icon'),
  iconName: z.string().trim().min(1).max(64).regex(/^[a-zA-Z0-9-]+$/),
  size: z.number().min(8).max(1024),
});

export const ImageElementSchema = BaseElementSchema.extend({
  type: z.literal('image'),
  src: SafeImageSrcSchema,
  width: z.number().min(1).max(4096),
  height: z.number().min(1).max(4096),
  fit: z.enum(['contain', 'cover', 'fill']).default('contain'),
});

export type TextElement = z.infer<typeof TextElementSchema>;
export type ShapeElement = z.infer<typeof ShapeElementSchema>;
export type IconElement = z.infer<typeof IconElementSchema>;
export type ImageElement = z.infer<typeof ImageElementSchema>;

export interface GroupElement extends z.infer<typeof BaseElementSchema> {
  type: 'group';
  children: SceneElement[];
}

export type SceneElement =
  | TextElement
  | ShapeElement
  | IconElement
  | ImageElement
  | GroupElement;

export const GroupElementSchema: z.ZodType<GroupElement, z.ZodTypeDef, unknown> = BaseElementSchema.extend({
  type: z.literal('group'),
  children: z.lazy(() => z.array(SceneElementSchema).max(40)),
});

export const SceneElementSchema: z.ZodType<SceneElement, z.ZodTypeDef, unknown> = z.lazy(() =>
  z.union([
    TextElementSchema,
    ShapeElementSchema,
    IconElementSchema,
    ImageElementSchema,
    GroupElementSchema,
  ])
);

export const BackgroundSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('solid'),
    color: SafeColorSchema,
  }),
  z.object({
    type: z.literal('gradient'),
    angle: z.number().min(0).max(360).default(135),
    stops: z
      .array(
        z.object({
          offset: z.number().min(0).max(1),
          color: SafeColorSchema,
        })
      )
      .min(2)
      .max(6),
  }),
  z.object({
    type: z.literal('transparent'),
  }),
]);

export const CanvasSchema = z.object({
  width: z.number().int().min(64).max(4096),
  height: z.number().int().min(64).max(4096),
  fps: z.number().int().min(12).max(120).default(30),
  durationMs: z.number().int().min(500).max(60000),
  background: BackgroundSchema,
});

export const TimelineSequenceItemSchema = z.object({
  trackId: z.string().min(1),
  elementId: z.string().min(1),
  startMs: z.number().min(0),
  endMs: z.number().min(0),
  overlapMs: z.number().min(0).optional(),
  label: z.string().max(120).optional(),
});

export const EditableParamSchema = z.object({
  id: z.string().min(1).max(80),
  label: z.string().min(1).max(120),
  kind: z.enum(['text', 'color', 'font', 'number', 'duration', 'easing']),
  target: z.enum(['canvas', 'element']),
  elementId: z.string().optional(),
  path: z.string().min(1).max(160),
  min: z.number().optional(),
  max: z.number().optional(),
  step: z.number().optional(),
});

export const SceneSpecSchema = z.object({
  version: z.literal('1.0').default('1.0'),
  meta: z.object({
    title: z.string().trim().min(1).max(120),
    description: z.string().trim().max(500).default(''),
    category: z.enum(PRESET_CATEGORIES).default('Custom'),
    aspectRatio: z.enum(ASPECT_RATIOS).default('16:9'),
    tags: z.array(z.string().max(40)).max(12).default([]),
  }),
  canvas: CanvasSchema,
  elements: z.array(SceneElementSchema).min(1).max(80),
  timeline: z
    .object({
      sequence: z.array(TimelineSequenceItemSchema).default([]),
    })
    .default({ sequence: [] }),
  editableParams: z.array(EditableParamSchema).max(40).default([]),
});

export type AnimationTrack = z.infer<typeof AnimationTrackSchema>;
export type ElementStyle = z.infer<typeof ElementStyleSchema>;
export type BackgroundSpec = z.infer<typeof BackgroundSchema>;
export type CanvasSpec = z.infer<typeof CanvasSchema>;
export type TimelineSequenceItem = z.infer<typeof TimelineSequenceItemSchema>;
export type EditableParam = z.infer<typeof EditableParamSchema>;
export type SceneSpec = z.infer<typeof SceneSpecSchema>;

export interface ValidationResult {
  success: true;
  data: SceneSpec;
}

export interface ValidationFailure {
  success: false;
  errors: string[];
  formattedError: string;
}

function getValueAtPath(value: unknown, path: (string | number)[]): unknown {
  let current = value;
  for (const segment of path) {
    if (Array.isArray(current) && typeof segment === 'number') {
      current = current[segment];
    } else if (current && typeof current === 'object' && typeof segment === 'string') {
      current = (current as Record<string, unknown>)[segment];
    } else {
      return undefined;
    }
  }
  return current;
}

/**
 * Memvalidasi objek JSON menjadi SceneSpec yang aman dan terstruktur.
 */
export function validateSceneSpec(input: unknown): ValidationResult | ValidationFailure {
  const parsed = SceneSpecSchema.safeParse(input);
  if (parsed.success) {
    return { success: true, data: parsed.data };
  }

  const errors = parsed.error.issues.map((issue) => {
    const path = issue.path.length > 0 ? issue.path.join('.') : 'root';
    if (
      issue.code === 'invalid_union' &&
      issue.path[0] === 'elements' &&
      typeof issue.path[1] === 'number' &&
      issue.path.length === 2
    ) {
      const element = getValueAtPath(input, issue.path);
      const type =
        element && typeof element === 'object' && !Array.isArray(element)
          ? (element as Record<string, unknown>).type
          : undefined;
      const requiredByType: Record<string, string> = {
        text: 'text',
        shape: 'shape,width,height',
        icon: 'iconName,size',
        image: 'src,width,height',
        group: 'children',
      };
      const typeHint =
        typeof type === 'string'
          ? `type "${type}" harus memiliki field wajib: ${requiredByType[type] ?? 'field sesuai tipe'}.`
          : 'type wajib salah satu dari text, shape, icon, image, group.';
      return `${path}: elemen tidak sesuai schema; ${typeHint}`;
    }
    return `${path}: ${issue.message}`;
  });

  return {
    success: false,
    errors,
    formattedError: errors.join('; '),
  };
}

/**
 * Mengubah rasio kanvas pada SceneSpec secara proporsional tanpa merusak struktur.
 */
export function resizeSceneToAspectRatio(spec: SceneSpec, targetRatio: AspectRatio): SceneSpec {
  const target = ASPECT_RATIO_DIMENSIONS[targetRatio];
  const oldW = spec.canvas.width;
  const oldH = spec.canvas.height;
  if (oldW === target.width && oldH === target.height && spec.meta.aspectRatio === targetRatio) {
    return spec;
  }

  const scaleX = target.width / oldW;
  const scaleY = target.height / oldH;
  const uniformScale = Math.min(scaleX, scaleY);

  const scaleAnim = (anim: AnimationTrack): AnimationTrack => {
    if (anim.property === 'x') {
      return { ...anim, from: Math.round(anim.from * scaleX), to: Math.round(anim.to * scaleX) };
    }
    if (anim.property === 'y') {
      return { ...anim, from: Math.round(anim.from * scaleY), to: Math.round(anim.to * scaleY) };
    }
    if (anim.property === 'width' || anim.property === 'height') {
      return { ...anim, from: Math.round(anim.from * uniformScale), to: Math.round(anim.to * uniformScale) };
    }
    return anim;
  };

  const scaleElement = (el: SceneElement): SceneElement => {
    const nextBase = {
      ...el,
      x: Math.round(el.x * scaleX),
      y: Math.round(el.y * scaleY),
      style: {
        ...el.style,
        fontSize: el.style.fontSize ? Math.max(12, Math.round(el.style.fontSize * uniformScale)) : undefined,
        strokeWidth: el.style.strokeWidth ? Math.max(1, Math.round(el.style.strokeWidth * uniformScale)) : undefined,
        borderRadius: el.style.borderRadius ? Math.round(el.style.borderRadius * uniformScale) : undefined,
      },
      animations: el.animations.map(scaleAnim),
    };

    if (el.type === 'shape') {
      return {
        ...nextBase,
        type: 'shape',
        shape: el.shape,
        width: Math.round(el.width * uniformScale),
        height: Math.round(el.height * uniformScale),
        x2: el.x2 !== undefined ? Math.round(el.x2 * scaleX) : undefined,
        y2: el.y2 !== undefined ? Math.round(el.y2 * scaleY) : undefined,
        pathData: el.pathData,
        dashArray: el.dashArray,
      };
    }

    if (el.type === 'icon') {
      return {
        ...nextBase,
        type: 'icon',
        iconName: el.iconName,
        size: Math.max(12, Math.round(el.size * uniformScale)),
      };
    }

    if (el.type === 'image') {
      return {
        ...nextBase,
        type: 'image',
        src: el.src,
        width: Math.round(el.width * uniformScale),
        height: Math.round(el.height * uniformScale),
        fit: el.fit,
      };
    }

    if (el.type === 'text') {
      return {
        ...nextBase,
        type: 'text',
        text: el.text,
        maxWidth: el.maxWidth ? Math.round(el.maxWidth * scaleX) : undefined,
        isCounter: el.isCounter,
        counterPrefix: el.counterPrefix,
        counterSuffix: el.counterSuffix,
        counterDecimals: el.counterDecimals,
      };
    }

    return {
      ...nextBase,
      type: 'group',
      children: el.children.map(scaleElement),
    };
  };

  return {
    ...spec,
    meta: {
      ...spec.meta,
      aspectRatio: targetRatio,
    },
    canvas: {
      ...spec.canvas,
      width: target.width,
      height: target.height,
    },
    elements: spec.elements.map(scaleElement),
  };
}

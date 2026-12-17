import { z } from 'zod';

const BrandConfigSchema = z.object({
  logoDataUrl: z.string().optional(),
  handle: z.string(),
  primaryColor: z.string(),
  accentColor: z.string(),
  bgColor: z.string(),
  textColor: z.string().optional(),
  fontStyle: z.enum(['modern_bold', 'editorial', 'playful']),
});

const CharacterConfigSchema = z.object({
  type: z.enum(['none', 'robot', 'custom']),
  customImageUrl: z.string().optional(),
  offsetX: z.number().min(-300).max(300).default(0),
  offsetY: z.number().min(-300).max(300).default(0),
});

const AudioConfigSchema = z.object({
  enabled: z.boolean(),
  includeSilentVersion: z.boolean(),
  mood: z.enum(['ceria', 'tenang', 'semangat', 'serius']),
});

const SlideSpecSchema = z.object({
  slideNumber: z.number().int().min(1),
  totalSlides: z.number().int().min(1),
  role: z.enum(['hook', 'point', 'cta']),
  duration: z.number().min(6).max(8),
  headline: z.string().trim().min(1).max(110),
  keywords: z.array(z.string().max(40)).max(6),
  bodyText: z.string().max(280),
  badgeText: z.string().max(60),
  supportType: z.enum(['chip', 'progress_ring', 'highlight_box', 'icon_badge']),
  layoutVariant: z
    .enum(['classic', 'split_card', 'minimal_quote', 'stat_focus', 'checklist'])
    .default('classic'),
  icon: z.string().optional(),
  textColor: z.string().optional(),
});

export const CarouselProjectSchema = z.object({
  aspectRatio: z.enum(['9:16', '16:9']),
  fps: z.literal(30),
  brand: BrandConfigSchema,
  character: CharacterConfigSchema,
  audio: AudioConfigSchema,
  slides: z.array(SlideSpecSchema).min(1),
});

export type SlideSpec = z.infer<typeof SlideSpecSchema>;
export type CarouselProject = z.infer<typeof CarouselProjectSchema>;


import { z } from 'zod';

export const BrandConfigSchema = z.object({
  logoDataUrl: z.string().optional(),
  handle: z.string(),
  primaryColor: z.string(),
  accentColor: z.string(),
  bgColor: z.string(),
  fontStyle: z.enum(['modern_bold', 'editorial', 'playful']),
});

export const CharacterConfigSchema = z.object({
  type: z.enum(['none', 'floating_robot', 'custom_image']),
  customImageUrl: z.string().optional(),
});

export const AudioConfigSchema = z.object({
  enabled: z.boolean(),
  includeSilentVersion: z.boolean(),
  mood: z.enum(['ceria', 'tenang', 'semangat', 'serius']),
});

export const SlideSpecSchema = z.object({
  slideNumber: z.number().int().min(1),
  totalSlides: z.number().int().min(1),
  role: z.enum(['hook', 'point', 'cta']),
  duration: z.number().min(6).max(8),
  headline: z.string().trim().min(1).max(110),
  keywords: z.array(z.string().max(40)).max(6),
  bodyText: z.string().max(280),
  badgeText: z.string().max(60),
  supportType: z.enum(['chip', 'progress_ring', 'highlight_box', 'icon_badge']),
});

export const CarouselProjectSchema = z.object({
  aspectRatio: z.enum(['4:5', '9:16', '1:1']),
  fps: z.literal(30),
  brand: BrandConfigSchema,
  character: CharacterConfigSchema,
  audio: AudioConfigSchema,
  slides: z.array(SlideSpecSchema).min(1),
});

export type BrandConfig = z.infer<typeof BrandConfigSchema>;
export type CharacterConfig = z.infer<typeof CharacterConfigSchema>;
export type AudioConfig = z.infer<typeof AudioConfigSchema>;
export type SlideSpec = z.infer<typeof SlideSpecSchema>;
export type CarouselProject = z.infer<typeof CarouselProjectSchema>;


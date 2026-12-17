import { describe, expect, it } from 'vitest';
import { CarouselProjectSchema } from './carousel';

const validProject = {
  aspectRatio: '9:16',
  fps: 30,
  brand: {
    handle: '@motionforge',
    primaryColor: '#2563eb',
    accentColor: '#facc15',
    bgColor: '#f8fafc',
    fontStyle: 'modern_bold',
  },
  character: { type: 'robot', offsetX: 0, offsetY: 0 },
  audio: {
    enabled: true,
    includeSilentVersion: true,
    mood: 'ceria',
  },
  slides: [
    {
      slideNumber: 1,
      totalSlides: 1,
      role: 'hook',
      duration: 6,
      headline: 'Headline',
      keywords: ['keyword'],
      bodyText: 'Body',
      badgeText: 'Badge',
      supportType: 'chip',
    },
  ],
} as const;

describe('CarouselProjectSchema', () => {
  it('menerima project carousel valid', () => {
    expect(CarouselProjectSchema.parse(validProject)).toEqual({
      ...validProject,
      slides: [{ ...validProject.slides[0], layoutVariant: 'classic' }],
    });
  });

  it('memberi default layout classic dan menerima ikon opsional', () => {
    const parsed = CarouselProjectSchema.parse(validProject);
    expect(parsed.slides[0]).toMatchObject({ layoutVariant: 'classic' });

    const withVisuals = CarouselProjectSchema.parse({
      ...validProject,
      slides: [
        {
          ...validProject.slides[0],
          layoutVariant: 'split_card',
          icon: 'wallet',
        },
      ],
    });

    expect(withVisuals.slides[0]).toMatchObject({
      layoutVariant: 'split_card',
      icon: 'wallet',
    });
  });

  it('menerima warna teks global dan override per slide', () => {
    const parsed = CarouselProjectSchema.parse({
      ...validProject,
      brand: { ...validProject.brand, textColor: '#f8fafc' },
      slides: [
        {
          ...validProject.slides[0],
          textColor: '#0f172a',
        },
      ],
    });

    expect(parsed.brand.textColor).toBe('#f8fafc');
    expect(parsed.slides[0].textColor).toBe('#0f172a');
  });

  it('menolak layoutVariant yang tidak dikenal', () => {
    expect(
      CarouselProjectSchema.safeParse({
        ...validProject,
        slides: [{ ...validProject.slides[0], layoutVariant: 'unknown' }],
      }).success
    ).toBe(false);
  });

  it('menolak durasi slide di luar batas 6-8 detik', () => {
    const tooShort = {
      ...validProject,
      slides: [{ ...validProject.slides[0], duration: 5.9 }],
    };
    const tooLong = {
      ...validProject,
      slides: [{ ...validProject.slides[0], duration: 8.1 }],
    };

    expect(CarouselProjectSchema.safeParse(tooShort).success).toBe(false);
    expect(CarouselProjectSchema.safeParse(tooLong).success).toBe(false);
  });

  it('menolak rasio dan FPS yang tidak didukung', () => {
    expect(
      CarouselProjectSchema.safeParse({ ...validProject, aspectRatio: '16:9' }).success
    ).toBe(true);
    expect(CarouselProjectSchema.safeParse({ ...validProject, aspectRatio: '4:5' }).success).toBe(
      false
    );
    expect(CarouselProjectSchema.safeParse({ ...validProject, fps: 60 }).success).toBe(false);
  });

  it('menerima tipe maskot dan offset default 0 hingga rentang ±300', () => {
    expect(
      CarouselProjectSchema.parse({
        ...validProject,
        character: { type: 'robot' },
      }).character
    ).toMatchObject({ offsetX: 0, offsetY: 0 });
    expect(
      CarouselProjectSchema.parse({
        ...validProject,
        character: { type: 'custom', offsetX: -300, offsetY: 300 },
      }).character
    ).toMatchObject({ type: 'custom', offsetX: -300, offsetY: 300 });
    expect(
      CarouselProjectSchema.parse({
        ...validProject,
        character: { type: 'none' },
      }).character
    ).toMatchObject({ type: 'none', offsetX: 0, offsetY: 0 });

    expect(
      CarouselProjectSchema.parse({
        ...validProject,
        character: { ...validProject.character, offsetX: -300, offsetY: 300 },
      }).character
    ).toMatchObject({ offsetX: -300, offsetY: 300 });

    for (const offset of [-301, 301]) {
      expect(
        CarouselProjectSchema.safeParse({
          ...validProject,
          character: { ...validProject.character, offsetX: offset },
        }).success
      ).toBe(false);
      expect(
        CarouselProjectSchema.safeParse({
          ...validProject,
          character: { ...validProject.character, offsetY: offset },
        }).success
      ).toBe(false);
    }
  });

  it('menampung headline hingga 110 karakter dan bodyText hingga 280 karakter', () => {
    const headline = 'H'.repeat(110);
    const bodyText = 'B'.repeat(280);
    const project = {
      ...validProject,
      slides: [{ ...validProject.slides[0], headline, bodyText }],
    };

    expect(CarouselProjectSchema.parse(project).slides[0]).toMatchObject({
      headline,
      bodyText,
    });
  });

  it('menolak headline dan bodyText yang melampaui batas kontrak', () => {
    expect(
      CarouselProjectSchema.safeParse({
        ...validProject,
        slides: [{ ...validProject.slides[0], headline: 'H'.repeat(111) }],
      }).success
    ).toBe(false);
    expect(
      CarouselProjectSchema.safeParse({
        ...validProject,
        slides: [{ ...validProject.slides[0], bodyText: 'B'.repeat(281) }],
      }).success
    ).toBe(false);
  });
});

import { describe, expect, it } from 'vitest';
import { CarouselProjectSchema } from './carousel';

const validProject = {
  aspectRatio: '4:5',
  fps: 30,
  brand: {
    handle: '@motionforge',
    primaryColor: '#2563eb',
    accentColor: '#facc15',
    bgColor: '#f8fafc',
    fontStyle: 'modern_bold',
  },
  character: { type: 'floating_robot' },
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
    expect(CarouselProjectSchema.parse(validProject)).toEqual(validProject);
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
    ).toBe(false);
    expect(CarouselProjectSchema.safeParse({ ...validProject, fps: 60 }).success).toBe(false);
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

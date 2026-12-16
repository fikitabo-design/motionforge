import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createMockCarousel,
  generateCarousel,
  generateCarouselWithOllama,
} from './carousel';

const script = [
  'Kenali kebutuhan audiens sebelum membuat konten.',
  'Susun satu pesan utama agar mudah dipahami.',
  'Gunakan visual sederhana untuk memperkuat poin.',
  'Tambahkan contoh nyata agar informasi lebih relevan.',
  'Simpan dan bagikan konten ini untuk dipraktikkan.',
].join('\n');

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('carousel generation', () => {
  it('memecah naskah menjadi slide berbeda dan menjaga durasi 6-8 detik', () => {
    const project = createMockCarousel(script, 5, '4:5');

    expect(project.slides).toHaveLength(5);
    expect(project.slides[0].headline).toContain('Kenali kebutuhan audiens');
    expect(project.slides[1].headline).toContain('Susun satu pesan utama');
    expect(project.slides[0].headline).not.toBe(project.slides[1].headline);
    expect(project.slides.every((slide) => slide.duration >= 6 && slide.duration <= 8)).toBe(
      true
    );
  });

  it('membatasi jumlah slide antara 3 dan 12', () => {
    expect(
      createMockCarousel('Satu poin singkat yang jelas.', 2, '1:1').slides
    ).toHaveLength(3);
    expect(createMockCarousel(script, 20, '9:16').slides).toHaveLength(12);
  });

  it('mengganti slide 1 dan 2 bila Ollama menghasilkan headline duplikat', async () => {
    const duplicateSlides = Array.from({ length: 5 }, (_, index) => ({
      slideNumber: index + 1,
      totalSlides: 5,
      role: index === 0 ? 'hook' : index === 4 ? 'cta' : 'point',
      duration: 6,
      headline: index < 2 ? 'Headline sama' : `Poin ${index + 1}`,
      keywords: ['konten'],
      bodyText: `Isi slide ${index + 1}`,
      badgeText: index === 0 ? 'MULAI DARI SINI' : `POIN ${index}`,
      supportType: 'chip',
    }));

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ response: JSON.stringify({ slides: duplicateSlides }) }),
      })
    );

    const project = await generateCarouselWithOllama(script, 5, '4:5');

    expect(project.slides[0].headline).toBe('Headline sama');
    expect(project.slides[1].headline).toContain('Susun satu pesan utama');
    expect(project.slides[1].headline).not.toBe(project.slides[0].headline);
  });

  it('mengganti isi slide 2 bila kontennya sama meski headline berbeda', async () => {
    const duplicateSlides = Array.from({ length: 5 }, (_, index) => ({
      slideNumber: index + 1,
      totalSlides: 5,
      role: index === 0 ? 'hook' : index === 4 ? 'cta' : 'point',
      duration: 6,
      headline: index === 0 ? 'Pembuka' : index === 1 ? 'Poin berbeda' : `Poin ${index + 1}`,
      keywords: ['konten'],
      bodyText: index < 2 ? 'Isi yang sama' : `Isi slide ${index + 1}`,
      badgeText: index === 0 ? 'MULAI DARI SINI' : `POIN ${index}`,
      supportType: 'chip',
    }));

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ response: JSON.stringify({ slides: duplicateSlides }) }),
      })
    );

    const project = await generateCarouselWithOllama(script, 5, '4:5');

    expect(project.slides[1].headline).toContain('Susun satu pesan utama');
    expect(project.slides[1].bodyText).not.toBe(project.slides[0].bodyText);
  });

  it('mempertahankan headline berbeda yang hanya memiliki awalan serupa', async () => {
    const slides = Array.from({ length: 5 }, (_, index) => ({
      slideNumber: index + 1,
      totalSlides: 5,
      role: index === 0 ? 'hook' : index === 4 ? 'cta' : 'point',
      duration: 6,
      headline:
        index === 0
          ? 'Panduan membuat konten'
          : index === 1
            ? 'Panduan membuat konten berkualitas'
            : `Poin ${index + 1}`,
      keywords: ['konten'],
      bodyText: `Isi slide ${index + 1}`,
      badgeText: index === 0 ? 'MULAI DARI SINI' : `POIN ${index}`,
      supportType: 'chip',
    }));

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ response: JSON.stringify({ slides }) }),
      })
    );

    const project = await generateCarouselWithOllama(script, 5, '4:5');

    expect(project.slides[1].headline).toBe('Panduan membuat konten berkualitas');
  });

  it('fallback ke mock ketika Ollama tidak dapat dijangkau', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('fetch failed')));

    const project = await generateCarousel(script, 4, '9:16');

    expect(project.aspectRatio).toBe('9:16');
    expect(project.slides).toHaveLength(5);
    expect(project.slides[0].headline).toContain('Kenali kebutuhan audiens');
  });

  it('tidak memotong naskah panjang atau membuang kata dari kalimat', () => {
    const longPoint =
      'Gunakan struktur konten yang jelas dengan pembuka singkat, penjelasan konkret, contoh relevan, dan langkah praktis yang dapat langsung diterapkan oleh audiens tanpa kehilangan konteks atau makna utama dari setiap poin yang disampaikan.';
    const project = createMockCarousel(
      `${longPoint}\nTambahkan ringkasan singkat agar audiens tetap mengingat pesan utama.`,
      4,
      '4:5'
    );
    const combinedText = project.slides
      .map((slide) => `${slide.headline} ${slide.bodyText}`)
      .join(' ');

    expect(project.slides.every((slide) => slide.headline.length <= 110)).toBe(true);
    expect(project.slides.every((slide) => slide.bodyText.length <= 280)).toBe(true);
    expect(combinedText).toContain('pembuka singkat');
    expect(combinedText).toContain('tanpa kehilangan konteks atau makna utama');
    expect(combinedText).toContain('Tambahkan ringkasan singkat');
  });

  it('tidak membuang poin ketika jumlah kalimat melebihi slideCount', () => {
    const points = [
      'Kenali kebutuhan audiens sebelum menyusun pesan.',
      'Tentukan satu tujuan utama untuk setiap slide.',
      'Gunakan contoh nyata agar informasi mudah dipahami.',
      'Buat visual sederhana tanpa mengurangi makna.',
      'Akhiri dengan ajakan yang jelas dan relevan.',
    ];
    const project = createMockCarousel(points.join('\n'), 3, '1:1');
    const combinedText = project.slides
      .map((slide) => `${slide.headline} ${slide.bodyText}`)
      .join(' ');

    expect(project.slides).toHaveLength(points.length);
    for (const point of points) {
      expect(combinedText).toContain(point.replace(/[.!?]+$/, ''));
    }
  });
});

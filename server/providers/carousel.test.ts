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

function ollamaResponse(payload: string) {
  return {
    ok: true,
    text: async () => JSON.stringify({ response: payload }),
  };
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('carousel generation', () => {
  it('memecah naskah menjadi slide berbeda dan menjaga durasi 6-8 detik', () => {
    const project = createMockCarousel(script, 5, '9:16');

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
      createMockCarousel('Satu poin singkat yang jelas.', 2, '16:9').slides
    ).toHaveLength(3);
    expect(createMockCarousel(script, 20, '9:16').slides).toHaveLength(12);
  });

  it('mempertahankan rasio landscape dan default robot', () => {
    const project = createMockCarousel(script, 5, '16:9');

    expect(project.aspectRatio).toBe('16:9');
    expect(project.character).toMatchObject({
      type: 'robot',
      offsetX: 0,
      offsetY: 0,
    });
  });

  it('memilih layout bervariasi dan ikon kontekstual untuk slide point', () => {
    const project = createMockCarousel(
      [
        'Kenali kebutuhan audiens.',
        'Atur anggaran gaji dan uang operasional.',
        'Catat waktu deadline untuk setiap tugas.',
        'Waspadai kesalahan berulang saat menyusun konten.',
        'Simpan dan bagikan panduan ini.',
      ].join('\n'),
      5,
      '9:16'
    );
    const pointSlides = project.slides.filter((slide) => slide.role === 'point');

    expect(pointSlides.map((slide) => slide.layoutVariant)).toEqual([
      'classic',
      'split_card',
      'minimal_quote',
    ]);
    expect(pointSlides.map((slide) => slide.icon)).toEqual([
      'wallet',
      'clock',
      'warning',
    ]);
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

    const fetchMock = vi.fn().mockResolvedValue(
      ollamaResponse(JSON.stringify({ slides: duplicateSlides }))
    );
    vi.stubGlobal('fetch', fetchMock);

    const project = await generateCarouselWithOllama(script, 5, '9:16');
    const requestBody = JSON.parse(fetchMock.mock.calls[0][1].body as string) as {
      format: string;
      prompt: string;
    };

    expect(project.slides[0].headline).toBe('Headline sama');
    expect(project.slides[1].headline).toContain('Susun satu pesan utama');
    expect(project.slides[1].headline).not.toBe(project.slides[0].headline);
    expect(project.character.type).toBe('robot');
    expect(requestBody.prompt).toContain('2–4 kartu ringkas');
    expect(requestBody.prompt).toContain('layoutVariant');
    expect(requestBody.prompt).toContain('icon kontekstual');
    expect(requestBody.format).toBe('json');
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
        ...ollamaResponse(JSON.stringify({ slides: duplicateSlides })),
      })
    );

    const project = await generateCarouselWithOllama(script, 5, '9:16');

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
        ...ollamaResponse(JSON.stringify({ slides })),
      })
    );

    const project = await generateCarouselWithOllama(script, 5, '9:16');

    expect(project.slides[1].headline).toBe('Panduan membuat konten berkualitas');
  });

  it('includes fenced JSON and validates the resulting carousel', async () => {
    const slides = Array.from({ length: 5 }, (_, index) => ({
      slideNumber: index + 1,
      totalSlides: 5,
      role: index === 0 ? 'hook' : index === 4 ? 'cta' : 'point',
      duration: 6,
      headline: `Headline ${index + 1}`,
      keywords: ['konten'],
      bodyText: `Isi slide ${index + 1}`,
      badgeText: index === 0 ? 'MULAI DARI SINI' : `POIN ${index}`,
      supportType: 'chip',
    }));
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        ollamaResponse(`\`\`\`json\n${JSON.stringify({ slides })}\n\`\`\``)
      )
    );

    const project = await generateCarouselWithOllama(script, 5, '9:16');

    expect(project.slides).toHaveLength(5);
    expect(project.slides[0].headline).toBe('Headline 1');
  });

  it('propagates Ollama connection errors instead of returning a mock carousel', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('fetch failed')));

    await expect(generateCarousel(script, 4, '9:16')).rejects.toThrow(
      'Tidak dapat terhubung ke Ollama'
    );
  });

  it('tidak memotong naskah panjang atau membuang kata dari kalimat', () => {
    const longPoint =
      'Gunakan struktur konten yang jelas dengan pembuka singkat, penjelasan konkret, contoh relevan, dan langkah praktis yang dapat langsung diterapkan oleh audiens tanpa kehilangan konteks atau makna utama dari setiap poin yang disampaikan.';
    const project = createMockCarousel(
      `${longPoint}\nTambahkan ringkasan singkat agar audiens tetap mengingat pesan utama.`,
      4,
      '9:16'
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
    const project = createMockCarousel(points.join('\n'), 3, '16:9');
    const combinedText = project.slides
      .map((slide) => `${slide.headline} ${slide.bodyText}`)
      .join(' ');

    expect(project.slides).toHaveLength(points.length);
    for (const point of points) {
      expect(combinedText).toContain(point.replace(/[.!?]+$/, ''));
    }
  });
});

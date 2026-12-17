import { describe, expect, it } from 'vitest';
import { splitScriptLocally } from './localSplitter';

const script = [
  'Kenali kebutuhan audiens sebelum membuat konten.',
  'Susun satu pesan utama agar mudah dipahami.',
  'Gunakan visual sederhana untuk memperkuat poin.',
  'Tambahkan contoh nyata agar informasi lebih relevan.',
  'Simpan dan bagikan konten ini untuk dipraktikkan.',
].join('\n');

describe('splitScriptLocally', () => {
  it('memecah naskah menjadi slide hook, point, dan CTA tanpa duplikasi', () => {
    const project = splitScriptLocally(script, { slideCount: 5 });

    expect(project.slides).toHaveLength(5);
    expect(project.slides[0].role).toBe('hook');
    expect(project.slides.slice(1, -1).every((slide) => slide.role === 'point')).toBe(true);
    expect(project.slides.at(-1)?.role).toBe('cta');
    expect(project.slides[0].headline).not.toBe(project.slides[1].headline);
    expect(project.aspectRatio).toBe('9:16');
  });

  it('applies landscape ratio and mascot defaults to offline projects', () => {
    const project = splitScriptLocally(script, { aspectRatio: '16:9' });

    expect(project.aspectRatio).toBe('16:9');
    expect(project.character).toMatchObject({ type: 'robot', offsetX: 0, offsetY: 0 });
  });

  it('menjaga seluruh poin panjang tanpa memotong kata atau kalimat', () => {
    const longPoint =
      'Gunakan struktur konten yang jelas dengan pembuka singkat, penjelasan konkret, contoh relevan, dan langkah praktis yang dapat langsung diterapkan oleh audiens tanpa kehilangan konteks atau makna utama dari setiap poin yang disampaikan.';
    const project = splitScriptLocally(`${longPoint}\nTambahkan ringkasan singkat.`, {
      slideCount: 4,
    });
    const combined = project.slides
      .map((slide) => `${slide.headline} ${slide.bodyText}`)
      .join(' ');

    expect(project.slides.every((slide) => slide.headline.length <= 110)).toBe(true);
    expect(project.slides.every((slide) => slide.bodyText.length <= 280)).toBe(true);
    expect(combined).toContain('pembuka singkat');
    expect(combined).toContain('tanpa kehilangan konteks atau makna utama');
    expect(combined).toContain('Tambahkan ringkasan singkat');
  });

  it('mengekstrak keyword, menghitung durasi, dan membatasi jumlah slide', () => {
    const project = splitScriptLocally(script, { slideCount: 20 });

    expect(project.slides).toHaveLength(5);
    expect(project.slides.every((slide) => slide.keywords.length > 0)).toBe(true);
    expect(project.slides.every((slide) => slide.duration >= 6 && slide.duration <= 8)).toBe(true);
  });

  it('menggunakan minimal tiga slide untuk naskah pendek', () => {
    const project = splitScriptLocally('Satu poin singkat.', { slideCount: 2 });

    expect(project.slides).toHaveLength(3);
    expect(project.slides[0].role).toBe('hook');
    expect(project.slides[2].role).toBe('cta');
  });

  it('tidak menggabungkan naskah melebihi kapasitas satu slide atau membuang teks', () => {
    const points = Array.from(
      { length: 8 },
      (_, index) =>
        `Poin ${index + 1}: ${'penjelasan konteks dan langkah praktis '.repeat(3)}${index + 1}.`
    );
    const project = splitScriptLocally(points.join('\n'), { slideCount: 3 });
    const combined = project.slides
      .map((slide) => `${slide.headline} ${slide.bodyText}`)
      .join(' ');

    expect(project.slides).toHaveLength(5);
    expect(project.slides.every((slide) => slide.headline.length <= 110)).toBe(true);
    expect(project.slides.every((slide) => slide.bodyText.length <= 280)).toBe(true);
    for (let index = 1; index <= points.length; index++) {
      expect(combined).toContain(`Poin ${index}:`);
    }
  });

  it.each([8, 9])(
    'mengelompokkan semua poin dari %i paragraf ke 4–6 slide offline',
    (paragraphCount) => {
      const paragraphs = Array.from(
        { length: paragraphCount },
        (_, index) =>
          `Poin ${index + 1}: Susun informasi utama dengan contoh yang jelas dan langkah yang mudah diterapkan.`
      );
      const project = splitScriptLocally(paragraphs.join('\n'), { slideCount: 3 });
      const pointSlides = project.slides.filter((slide) => slide.role === 'point');
      const allSlideText = project.slides
        .map((slide) => `${slide.headline} ${slide.bodyText}`)
        .join(' ');

      expect(project.slides.length).toBeGreaterThanOrEqual(4);
      expect(project.slides.length).toBeLessThanOrEqual(6);
      expect(project.slides[0].role).toBe('hook');
      expect(project.slides.at(-1)?.role).toBe('cta');
      expect(pointSlides.every((slide, index) => slide.badgeText === `POIN ${index + 1}`)).toBe(
        true
      );
      expect(
        pointSlides.every((slide) => {
          const text = `${slide.headline} ${slide.bodyText}`;
          return (text.match(/Poin \d+:/g) ?? []).length >= 2 &&
            (text.match(/Poin \d+:/g) ?? []).length <= 4;
        })
      ).toBe(true);

      for (let index = 1; index <= paragraphCount; index++) {
        expect(allSlideText).toContain(`Poin ${index}:`);
      }
    }
  );
});

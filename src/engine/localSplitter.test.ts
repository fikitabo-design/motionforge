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
});

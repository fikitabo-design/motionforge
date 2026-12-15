import { CarouselProjectSchema, type CarouselProject } from '../../src/schema/carousel';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function splitScriptIntoBlocks(script: string): string[] {
  const clean = script.trim().replace(/^buatkan isinya tentang:\s*/i, '').trim();
  // Pisahkan berdasarkan baris baru (paragraf) terlebih dahulu agar struktur thread terjaga
  const paragraphs = clean
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  if (paragraphs.length >= 3) {
    return paragraphs;
  }

  // Jika hanya satu paragraf panjang, pecah per kalimat
  const sentences = clean
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  if (sentences.length >= 3) {
    return sentences;
  }

  // Fallback jika input sangat pendek (mis. topik singkat)
  return [
    clean || 'Panduan Praktis Membuat Konten Berkualitas',
    'Mulai dengan pesan utama yang jelas agar audiens langsung paham manfaatnya dalam hitungan detik.',
    'Fokus membahas satu ide per slide supaya alur baca ringan dan tidak melelahkan mata.',
    'Gunakan sorotan kata kunci penting agar poin inti langsung tertangkap sekilas.',
    'Simpan dan bagikan konten ini sebagai panduan untuk praktik berikutnya!',
  ];
}

function makeSlideFromText(
  text: string,
  slideNumber: number,
  totalSlides: number,
  role: 'hook' | 'point' | 'cta'
): CarouselProject['slides'][number] {
  const cleanText = text.replace(/\s+/g, ' ').trim();
  const sentences = cleanText.split(/(?<=[.!?])\s+/).filter(Boolean);
  const words = cleanText.split(/\s+/).filter(Boolean);

  let headline = '';
  let bodyText = '';

  if (sentences.length >= 2) {
    headline = sentences[0].replace(/[.!?]+$/, '');
    bodyText = sentences.slice(1).join(' ');
  } else if (words.length > 8) {
    headline = words.slice(0, 6).join(' ');
    bodyText = words.slice(6).join(' ');
  } else {
    headline = cleanText.replace(/[.!?]+$/, '');
    bodyText =
      role === 'hook'
        ? 'Geser untuk membaca poin-poin pentingnya secara berurutan.'
        : role === 'cta'
          ? 'Simpan postingan ini dan bagikan pendapatmu di kolom komentar!'
          : 'Terapkan langkah ini secara konsisten untuk hasil yang lebih maksimal.';
  }

  const keywords = words
    .map((w) => w.replace(/[^a-zA-Z0-9À-ÿ]/g, ''))
    .filter((w) => w.length >= 5)
    .slice(0, 3);

  const totalChars = headline.length + bodyText.length;
  const duration = Math.max(6, Math.min(8, 6 + Math.round(totalChars / 65)));

  return {
    slideNumber,
    totalSlides,
    role,
    duration,
    headline,
    keywords,
    bodyText,
    badgeText:
      role === 'hook'
        ? 'MULAI DARI SINI'
        : role === 'cta'
          ? 'AKSI SEKARANG'
          : `POIN ${slideNumber - 1}`,
    supportType: (['chip', 'progress_ring', 'highlight_box', 'icon_badge'][
      (slideNumber - 1) % 4
    ] as CarouselProject['slides'][number]['supportType']),
  };
}

export function createMockCarousel(
  script: string,
  slideCount: number,
  aspectRatio: '4:5' | '9:16' | '1:1',
  brandOverrides?: Partial<CarouselProject['brand']>,
  characterOverrides?: Partial<CarouselProject['character']>,
  audioOverrides?: Partial<CarouselProject['audio']>
): CarouselProject {
  const blocks = splitScriptIntoBlocks(script);
  const count = Math.max(3, Math.min(12, slideCount));

  // Slide 1 khusus mengambil blok ke-0 (Hook/Judul)
  const hookBlock = blocks[0];
  // Slide terakhir khusus mengambil blok terakhir (jika >= 3 blok) atau kalimat penutup
  const hasDistinctCta = blocks.length >= 3;
  const ctaBlock = hasDistinctCta
    ? blocks[blocks.length - 1]
    : 'Simpan konten ini sebagai panduan dan tulis pendapatmu di komentar!';

  // Blok tengah eksklusif untuk Slide 2 sampai Slide (count - 1), TIDAK mengulang blok ke-0
  const middlePool = hasDistinctCta ? blocks.slice(1, -1) : blocks.slice(1);
  const safeMiddlePool =
    middlePool.length > 0
      ? middlePool
      : ['Pahami inti masalah audiens sebelum menyusun visual.', 'Sampaikan satu pesan kunci agar mudah diingat.'];

  const slides: CarouselProject['slides'] = [];

  for (let i = 0; i < count; i++) {
    const role: 'hook' | 'point' | 'cta' =
      i === 0 ? 'hook' : i === count - 1 ? 'cta' : 'point';

    let sourceText = '';
    if (role === 'hook') {
      sourceText = hookBlock;
    } else if (role === 'cta') {
      sourceText = ctaBlock;
    } else {
      sourceText = safeMiddlePool[(i - 1) % safeMiddlePool.length];
    }

    slides.push(makeSlideFromText(sourceText, i + 1, count, role));
  }

  const project: CarouselProject = {
    aspectRatio,
    fps: 30,
    brand: {
      handle: '@akunmu',
      primaryColor: '#2563eb',
      accentColor: '#facc15',
      bgColor: '#f8fafc',
      fontStyle: 'modern_bold',
      ...brandOverrides,
    },
    character: { type: 'floating_robot', ...characterOverrides },
    audio: { enabled: true, includeSilentVersion: true, mood: 'ceria', ...audioOverrides },
    slides,
  };

  return CarouselProjectSchema.parse(project);
}

export async function generateCarouselWithOllama(
  script: string,
  slideCount: number,
  aspectRatio: '4:5' | '9:16' | '1:1'
): Promise<CarouselProject> {
  const baseUrl = process.env.OLLAMA_BASE_URL || 'http://localhost:11434';
  const model = process.env.OLLAMA_MODEL || 'qwen2.5-coder:3b';
  const blocks = splitScriptIntoBlocks(script);

  const prompt = `Pecah naskah berikut menjadi tepat ${slideCount} slide carousel yang BERBEDA tiap slidenya.
ATURAN WAJIB:
1. Slide 1 (role: "hook") HANYA berisi judul/pembuka dari paragraf pertama.
2. Slide 2 (role: "point") WAJIB langsung membahas paragraf/poin kedua. DILARANG mengulang teks Slide 1!
3. Slide 3 sampai ${slideCount - 1} (role: "point") masing-masing membahas satu poin berikutnya secara berurutan.
4. Slide ${slideCount} (role: "cta") berisi kalimat penutup/ajakan interaksi.
5. Gunakan pilihan kata asli dari naskah, jangan mengarang angka/klaim baru.

Kembalikan HANYA JSON valid dengan format:
{"slides":[{"slideNumber":1,"totalSlides":${slideCount},"role":"hook","duration":6,"headline":"...","keywords":["..."],"bodyText":"...","badgeText":"MULAI DARI SINI","supportType":"chip"}]}

Naskah:
${script}`;

  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const controller = new AbortController();
      // Naikkan timeout menjadi 45 detik agar CPU laptop sempat menyelesaikan generasi
      const timeout = setTimeout(() => controller.abort(), 45_000);
      const response = await fetch(`${baseUrl}/api/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          model,
          prompt,
          stream: false,
          format: 'json',
          keep_alive: '10m',
          options: { temperature: 0.1, num_ctx: 2048, num_predict: 1200 },
        }),
      });
      clearTimeout(timeout);
      if (!response.ok) throw new Error(`Ollama HTTP ${response.status}`);

      const data = (await response.json()) as { response?: string };
      const sanitized = (data.response || '').replace(/```(?:json)?/gi, '').trim();
      const start = sanitized.indexOf('{');
      const end = sanitized.lastIndexOf('}');
      const parsed = JSON.parse(
        start >= 0 && end >= start ? sanitized.slice(start, end + 1) : sanitized
      );

      // Penjaga anti-duplikasi: pastikan Slide 1 dan Slide 2 tidak sama
      if (Array.isArray(parsed.slides) && parsed.slides.length >= 2) {
        const s1 = String(parsed.slides[0]?.headline || '').toLowerCase().trim();
        const s2 = String(parsed.slides[1]?.headline || '').toLowerCase().trim();
        if (s1 && s2 && (s1 === s2 || s2.startsWith(s1.slice(0, 15)))) {
          const fallbackBlock = blocks[1] || blocks[0];
          const replacement = makeSlideFromText(fallbackBlock, 2, parsed.slides.length, 'point');
          parsed.slides[1] = { ...parsed.slides[1], ...replacement };
        }
      }

      const project = CarouselProjectSchema.parse({
        aspectRatio,
        fps: 30,
        brand: {
          handle: '@akunmu',
          primaryColor: '#2563eb',
          accentColor: '#facc15',
          bgColor: '#f8fafc',
          fontStyle: 'modern_bold',
        },
        character: { type: 'floating_robot' },
        audio: { enabled: true, includeSilentVersion: true, mood: 'ceria' },
        ...('brand' in parsed ? { brand: parsed.brand } : {}),
        ...('character' in parsed ? { character: parsed.character } : {}),
        ...('audio' in parsed ? { audio: parsed.audio } : {}),
        slides: parsed.slides,
      });

      return project;
    } catch (error) {
      lastError = error;
      await sleep(200);
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Ollama gagal menghasilkan storyboard valid');
}

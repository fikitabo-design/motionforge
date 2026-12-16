import { CarouselProjectSchema, type CarouselProject } from '../../src/schema/carousel';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const HEADLINE_MAX_LENGTH = 110;
const BODY_MAX_LENGTH = 280;
const SLIDE_TEXT_MAX_LENGTH = HEADLINE_MAX_LENGTH + BODY_MAX_LENGTH;

function normalizeText(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

function normalizeDuplicateText(text: unknown): string {
  return typeof text === 'string' ? normalizeText(text).toLowerCase() : '';
}

function splitAtSafeBoundary(text: string, maxLength: number): [string, string] {
  if (text.length <= maxLength) return [text, ''];

  const candidate = text.slice(0, maxLength + 1);
  const boundaryPattern = /[.!?;:,\u2014\u2013]\s+/g;
  let boundary = -1;
  let match: RegExpExecArray | null;

  while ((match = boundaryPattern.exec(candidate)) !== null) {
    if (match.index + match[0].length <= maxLength) {
      boundary = match.index + match[0].length;
    }
  }

  if (boundary < 0) {
    const wordBoundary = candidate.lastIndexOf(' ', maxLength);
    boundary = wordBoundary > 0 ? wordBoundary + 1 : maxLength;
  }

  return [text.slice(0, boundary).trim(), text.slice(boundary).trim()];
}

function splitSentenceIntoBlocks(sentence: string): string[] {
  const clean = normalizeText(sentence);
  if (!clean) return [];

  const blocks: string[] = [];
  let remaining = clean;
  while (remaining.length > SLIDE_TEXT_MAX_LENGTH) {
    const [block, rest] = splitAtSafeBoundary(remaining, SLIDE_TEXT_MAX_LENGTH);
    blocks.push(block);
    remaining = rest;
  }
  if (remaining) blocks.push(remaining);
  return blocks;
}

function splitScriptIntoBlocks(script: string): string[] {
  const clean = script.trim().replace(/^buatkan isinya tentang:\s*/i, '').trim();
  if (!clean) {
    return [
      'Panduan Praktis Membuat Konten Berkualitas.',
      'Mulai dengan pesan utama yang jelas agar audiens langsung paham manfaatnya.',
      'Fokus membahas satu ide per slide supaya alur baca ringan dan tidak melelahkan mata.',
      'Gunakan sorotan kata kunci penting agar poin inti langsung tertangkap sekilas.',
      'Simpan dan bagikan konten ini sebagai panduan untuk praktik berikutnya!',
    ];
  }

  const sentences = clean
    .split(/(?<=[.!?])(?:\s+|\n+)/)
    .map(normalizeText)
    .filter(Boolean);

  const blocks: string[] = [];
  for (const sentence of sentences) {
    blocks.push(...splitSentenceIntoBlocks(sentence));
  }
  return blocks;
}

function makeSlideFromText(
  text: string,
  slideNumber: number,
  totalSlides: number,
  role: 'hook' | 'point' | 'cta'
): CarouselProject['slides'][number] {
  const cleanText = normalizeText(text);
  const sentenceMatch = /^(.+?[.!?])(?=\s|$)/.exec(cleanText);
  const firstSentence = sentenceMatch?.[1] ?? cleanText;
  const remainingText = normalizeText(cleanText.slice(firstSentence.length));

  let headline = firstSentence.replace(/[.!?]+$/, '');
  let bodyText = remainingText;

  if (headline.length > HEADLINE_MAX_LENGTH) {
    const [headlinePart, headlineRemainder] = splitAtSafeBoundary(headline, HEADLINE_MAX_LENGTH);
    headline = headlinePart;
    bodyText = normalizeText(`${headlineRemainder} ${bodyText}`);
  }

  if (bodyText.length > BODY_MAX_LENGTH) {
    const [bodyPart] = splitAtSafeBoundary(bodyText, BODY_MAX_LENGTH);
    bodyText = bodyPart;
  }

  if (!bodyText) {
    bodyText =
      role === 'hook'
        ? 'Geser untuk membaca poin-poin pentingnya secara berurutan.'
        : role === 'cta'
          ? 'Simpan postingan ini dan bagikan pendapatmu di kolom komentar!'
          : 'Terapkan langkah ini secara konsisten untuk hasil yang lebih maksimal.';
  }

  const words = cleanText.split(/\s+/).filter(Boolean);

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
  const count = Math.max(
    3,
    Math.min(12, Math.max(slideCount, blocks.length))
  );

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
6. Jangan memotong kata atau kalimat. Setiap headline maksimal 110 karakter dan bodyText maksimal 280 karakter.
7. Jika satu poin terlalu panjang, pecah menjadi dua slide berurutan tanpa membuang isi.
8. Pisahkan hanya pada batas kalimat atau klausa utuh; jangan mengakhiri kalimat secara paksa.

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
      let response: Response;
      try {
        response = await fetch(`${baseUrl}/api/generate`, {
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
      } finally {
        clearTimeout(timeout);
      }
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
        const firstSlide = parsed.slides[0];
        const secondSlide = parsed.slides[1];
        const firstHeadline = normalizeDuplicateText(firstSlide?.headline);
        const secondHeadline = normalizeDuplicateText(secondSlide?.headline);
        const firstBody = normalizeDuplicateText(firstSlide?.bodyText);
        const secondBody = normalizeDuplicateText(secondSlide?.bodyText);
        const firstContent = normalizeDuplicateText(
          `${String(firstSlide?.headline || '')} ${String(firstSlide?.bodyText || '')}`
        );
        const secondContent = normalizeDuplicateText(
          `${String(secondSlide?.headline || '')} ${String(secondSlide?.bodyText || '')}`
        );
        const duplicates =
          (firstHeadline && firstHeadline === secondHeadline) ||
          (firstBody && firstBody === secondBody) ||
          (firstContent && firstContent === secondContent);

        if (duplicates) {
          const fallbackCandidates = [
            ...blocks.slice(1),
            'Pahami inti masalah audiens sebelum menyusun visual.',
            'Sampaikan satu pesan kunci agar mudah diingat.',
          ];
          const fallbackBlock =
            fallbackCandidates.find(
              (block) =>
                normalizeDuplicateText(
                  makeSlideFromText(block, 2, parsed.slides.length, 'point').headline
                ) !== firstHeadline
            ) ?? 'Lanjutkan dengan langkah berikutnya secara bertahap.';
          const replacement = makeSlideFromText(fallbackBlock, 2, parsed.slides.length, 'point');
          parsed.slides[1] = { ...secondSlide, ...replacement };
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

export async function generateCarousel(
  script: string,
  slideCount: number,
  aspectRatio: '4:5' | '9:16' | '1:1',
  brandOverrides?: Partial<CarouselProject['brand']>,
  characterOverrides?: Partial<CarouselProject['character']>,
  audioOverrides?: Partial<CarouselProject['audio']>
): Promise<CarouselProject> {
  try {
    return await generateCarouselWithOllama(script, slideCount, aspectRatio);
  } catch {
    return createMockCarousel(
      script,
      slideCount,
      aspectRatio,
      brandOverrides,
      characterOverrides,
      audioOverrides
    );
  }
}

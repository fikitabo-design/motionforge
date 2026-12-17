import { CarouselProjectSchema, type CarouselProject } from '../../src/schema/carousel';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const HEADLINE_MAX_LENGTH = 110;
const BODY_MAX_LENGTH = 280;
const SLIDE_TEXT_MAX_LENGTH = HEADLINE_MAX_LENGTH + BODY_MAX_LENGTH;
const OLLAMA_TIMEOUT_MS = 180_000;
const LAYOUT_VARIANTS = [
  'classic',
  'split_card',
  'minimal_quote',
  'stat_focus',
  'checklist',
] as const;
const ICON_NAMES = [
  'sparkles',
  'lightbulb',
  'rocket',
  'target',
  'clock',
  'wallet',
  'chart_up',
  'warning',
  'check_circle',
  'chat',
  'book',
  'brain',
  'heart',
  'star',
  'shield',
  'users',
  'zap',
  'flame',
  'arrow_right',
] as const;

type LayoutVariant = (typeof LAYOUT_VARIANTS)[number];
type IconName = (typeof ICON_NAMES)[number];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function extractCarouselJson(text: string): Record<string, unknown> {
  const cleaned = text.replace(/```(?:json)?/gi, '').trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start < 0 || end < start) {
    throw new Error('Ollama tidak mengembalikan objek JSON carousel.');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned.slice(start, end + 1));
  } catch (error) {
    const detail = error instanceof Error ? error.message : 'format JSON tidak dikenal';
    throw new Error(`JSON carousel dari Ollama tidak valid: ${detail}`);
  }

  if (!isRecord(parsed)) {
    throw new Error('Respons Ollama harus berupa objek JSON carousel.');
  }
  return parsed;
}

function readOllamaError(text: string): string {
  try {
    const parsed: unknown = JSON.parse(text);
    if (isRecord(parsed) && typeof parsed.error === 'string') {
      return parsed.error;
    }
  } catch {
    // Keep the HTTP status when Ollama does not return a JSON error body.
  }
  return text.trim().slice(0, 300);
}

function normalizeText(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

function normalizeDuplicateText(text: unknown): string {
  return typeof text === 'string' ? normalizeText(text).toLowerCase() : '';
}

function selectIconForText(text: string): IconName {
  const normalized = normalizeText(text).toLowerCase();
  const groups: Array<[IconName, string[]]> = [
    ['wallet', ['uang', 'gaji', 'keuangan', 'budget', 'profit', 'penjualan', 'revenue']],
    ['chart_up', ['grafik', 'statistik', 'pertumbuhan', 'peningkatan', 'naik', 'data']],
    ['clock', ['waktu', 'jadwal', 'deadline', 'durasi', 'jam', 'cepat']],
    ['warning', ['kesalahan', 'bahaya', 'risiko', 'peringatan', 'hindari']],
    ['target', ['target', 'tujuan', 'sasaran', 'goal']],
    ['rocket', ['mulai', 'luncurkan', 'aksi', 'langkah', 'eksekusi']],
    ['users', ['tim', 'team', 'audien', 'komunitas', 'pengguna']],
    ['book', ['belajar', 'baca', 'materi', 'panduan', 'pelajaran']],
    ['brain', ['strategi', 'pikiran', 'analisis', 'otak', 'logika']],
    ['chat', ['diskusi', 'komentar', 'feedback', 'chat', 'cerita']],
    ['shield', ['aman', 'privasi', 'keamanan', 'percaya']],
    ['heart', ['cinta', 'peduli', 'sehat', 'kasih']],
    ['flame', ['semangat', 'motivasi', 'viral', 'panas']],
    ['zap', ['energi', 'cepat', 'daya', 'efisien']],
    ['star', ['favorit', 'unggulan', 'bonus', 'istimewa']],
    ['lightbulb', ['tips', 'ide', 'inspirasi', 'solusi', 'saran']],
  ];
  for (const [icon, keywords] of groups) {
    if (keywords.some((keyword) => normalized.includes(keyword))) return icon;
  }
  return 'sparkles';
}

function selectLayoutVariant(pointIndex: number): LayoutVariant {
  return LAYOUT_VARIANTS[pointIndex % LAYOUT_VARIANTS.length];
}

function applySmartVisuals(slides: unknown[]): unknown[] {
  let pointIndex = 0;
  let previousLayout: LayoutVariant | null = null;

  return slides.map((slide) => {
    if (!isRecord(slide) || slide.role !== 'point') return slide;
    const candidateLayout =
      typeof slide.layoutVariant === 'string' &&
      LAYOUT_VARIANTS.includes(slide.layoutVariant as LayoutVariant)
        ? (slide.layoutVariant as LayoutVariant)
        : selectLayoutVariant(pointIndex);
    let layoutVariant = candidateLayout;
    if (layoutVariant === previousLayout) {
      layoutVariant = selectLayoutVariant(pointIndex + 1);
    }
    previousLayout = layoutVariant;

    const icon =
      typeof slide.icon === 'string' && ICON_NAMES.includes(slide.icon as IconName)
        ? (slide.icon as IconName)
        : selectIconForText(
            `${typeof slide.headline === 'string' ? slide.headline : ''} ${
              typeof slide.bodyText === 'string' ? slide.bodyText : ''
            }`
          );
    pointIndex += 1;
    return { ...slide, layoutVariant, icon };
  });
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
    layoutVariant:
      role === 'point'
        ? selectLayoutVariant(Math.max(0, slideNumber - 2))
        : 'classic',
    icon: selectIconForText(cleanText),
  };
}

export function createMockCarousel(
  script: string,
  slideCount: number,
  aspectRatio: '9:16' | '16:9',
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
    character: { type: 'robot', offsetX: 0, offsetY: 0, ...characterOverrides },
    audio: { enabled: true, includeSilentVersion: true, mood: 'ceria', ...audioOverrides },
    slides,
  };

  return CarouselProjectSchema.parse(project);
}

export async function generateCarouselWithOllama(
  script: string,
  slideCount: number,
  aspectRatio: '9:16' | '16:9'
): Promise<CarouselProject> {
  const baseUrl = process.env.OLLAMA_BASE_URL || 'http://localhost:11434';
  const model = process.env.OLLAMA_MODEL || 'qwen2.5-coder:3b';
  const blocks = splitScriptIntoBlocks(script);

  const prompt = `Pecah naskah berikut menjadi tepat ${slideCount} slide carousel yang BERBEDA tiap slidenya.
ATURAN WAJIB:
1. Slide 1 (role: "hook") HANYA berisi judul/pembuka dari paragraf pertama.
2. Slide 2 (role: "point") WAJIB langsung membahas paragraf/poin kedua. DILARANG mengulang teks Slide 1!
  3. Setiap slide "point" menampilkan 2–4 kartu ringkas: headline adalah satu poin, lalu bodyText berisi 1–3 poin tambahan sebagai kalimat pendek terpisah.
  4. Slide 3 sampai ${slideCount - 1} (role: "point") melanjutkan poin berikutnya secara berurutan; kelompokkan 2–4 poin terkait per slide tanpa mengulang.
  5. Slide ${slideCount} (role: "cta") berisi kalimat penutup/ajakan interaksi.
  6. Gunakan pilihan kata asli dari naskah, jangan mengarang angka/klaim baru.
  7. Jangan memotong kata atau kalimat. Setiap headline maksimal 110 karakter dan total bodyText maksimal 280 karakter.
  8. Jika teks tidak muat, ringkas dengan tetap menjaga makna atau pindahkan poin utuh ke slide point berikutnya.
  9. Pisahkan poin di bodyText dengan kalimat pendek; jangan mengakhiri kalimat secara paksa.
10. Untuk setiap slide "point", pilih layoutVariant dari: classic, split_card, minimal_quote, stat_focus, checklist. Variasikan antar-slide tengah dan jangan memakai layout yang sama secara berurutan.
11. Pilih icon kontekstual dari: sparkles, lightbulb, rocket, target, clock, wallet, chart_up, warning, check_circle, chat, book, brain, heart, star, shield, users, zap, flame, arrow_right. Gunakan kunci yang paling relevan dengan isi teks.

Kembalikan HANYA JSON valid dengan format:
{"slides":[{"slideNumber":1,"totalSlides":${slideCount},"role":"hook","duration":6,"headline":"...","keywords":["..."],"bodyText":"...","badgeText":"MULAI DARI SINI","supportType":"chip","layoutVariant":"classic","icon":"sparkles"}]}

Naskah:
${script}`;

  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), OLLAMA_TIMEOUT_MS);
    try {
      const response = await fetch(`${baseUrl}/api/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          model,
          prompt,
          stream: false,
          format: 'json',
          think: false,
          keep_alive: '10m',
          options: { temperature: 0.1, num_ctx: 2048, num_predict: 1024 },
        }),
      });
      const responseText = await response.text();
      if (!response.ok) {
        const detail = readOllamaError(responseText);
        throw new Error(
          `Ollama mengembalikan HTTP ${response.status}${detail ? `: ${detail}` : '.'}`
        );
      }

      let envelope: unknown;
      try {
        envelope = JSON.parse(responseText);
      } catch (error) {
        const detail = error instanceof Error ? error.message : 'format JSON tidak dikenal';
        throw new Error(`Respons API Ollama bukan JSON yang valid: ${detail}`);
      }
      if (!isRecord(envelope) || typeof envelope.response !== 'string') {
        throw new Error('Respons API Ollama tidak memiliki properti response berupa teks.');
      }
      const parsed = extractCarouselJson(envelope.response);
      const parsedSlides = Array.isArray(parsed.slides) ? parsed.slides : null;

      // Penjaga anti-duplikasi: pastikan Slide 1 dan Slide 2 tidak sama
      if (parsedSlides && parsedSlides.length >= 2) {
        const firstSlide = parsedSlides[0];
        const secondSlide = parsedSlides[1];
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
                  makeSlideFromText(block, 2, parsedSlides.length, 'point').headline
                ) !== firstHeadline
            ) ?? 'Lanjutkan dengan langkah berikutnya secara bertahap.';
          const replacement = makeSlideFromText(fallbackBlock, 2, parsedSlides.length, 'point');
          parsedSlides[1] = { ...secondSlide, ...replacement };
        }
      }

      const smartSlides = parsedSlides ? applySmartVisuals(parsedSlides) : null;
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
        character: { type: 'robot', offsetX: 0, offsetY: 0 },
        audio: { enabled: true, includeSilentVersion: true, mood: 'ceria' },
        ...('brand' in parsed ? { brand: parsed.brand } : {}),
        ...('character' in parsed ? { character: parsed.character } : {}),
        ...('audio' in parsed ? { audio: parsed.audio } : {}),
        slides: smartSlides ?? parsed.slides,
      });

      return project;
    } catch (error) {
      if (controller.signal.aborted) {
        lastError = new Error(
          `Ollama tidak merespons di ${baseUrl} dalam ${OLLAMA_TIMEOUT_MS / 1000} detik.`
        );
      } else if (error instanceof TypeError) {
        lastError = new Error(
          `Tidak dapat terhubung ke Ollama di ${baseUrl}. Pastikan Ollama sedang berjalan.`
        );
      } else {
        lastError = error;
      }
    } finally {
      clearTimeout(timeout);
    }
    if (attempt < 1) await sleep(200);
  }
  throw lastError instanceof Error ? lastError : new Error('Ollama gagal menghasilkan storyboard valid');
}

export async function generateCarousel(
  script: string,
  slideCount: number,
  aspectRatio: '9:16' | '16:9',
  brandOverrides?: Partial<CarouselProject['brand']>,
  characterOverrides?: Partial<CarouselProject['character']>,
  audioOverrides?: Partial<CarouselProject['audio']>
): Promise<CarouselProject> {
  const project = await generateCarouselWithOllama(script, slideCount, aspectRatio);
  return CarouselProjectSchema.parse({
    ...project,
    brand: { ...project.brand, ...brandOverrides },
    character: { ...project.character, ...characterOverrides },
    audio: { ...project.audio, ...audioOverrides },
  });
}

import { CarouselProjectSchema, type CarouselProject } from '../schema/carousel';

const MIN_SLIDES = 3;
const MAX_SLIDES = 12;
const HEADLINE_MAX_LENGTH = 110;
const BODY_MAX_LENGTH = 280;
const SLIDE_TEXT_MAX_LENGTH = HEADLINE_MAX_LENGTH + BODY_MAX_LENGTH;

const STOP_WORDS = new Set([
  'yang',
  'dan',
  'atau',
  'untuk',
  'dengan',
  'dari',
  'ke',
  'di',
  'ini',
  'itu',
  'agar',
  'supaya',
  'oleh',
  'pada',
  'sebagai',
  'akan',
  'bisa',
  'dapat',
  'lebih',
  'sudah',
  'tidak',
  'the',
  'and',
  'for',
  'with',
  'from',
  'that',
  'this',
  'into',
  'your',
  'you',
]);

export interface LocalSplitterOptions {
  slideCount?: number;
  aspectRatio?: CarouselProject['aspectRatio'];
  brand?: Partial<CarouselProject['brand']>;
  character?: Partial<CarouselProject['character']>;
  audio?: Partial<CarouselProject['audio']>;
}

function normalizeText(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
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

function splitLongUnit(unit: string): string[] {
  const blocks: string[] = [];
  let remaining = normalizeText(unit);

  while (remaining.length > SLIDE_TEXT_MAX_LENGTH) {
    const [block, rest] = splitAtSafeBoundary(remaining, SLIDE_TEXT_MAX_LENGTH);
    blocks.push(block);
    remaining = rest;
  }
  if (remaining) blocks.push(remaining);
  return blocks;
}

function splitParagraphs(text: string): string[] {
  const normalized = text.trim().replace(/^buatkan isinya tentang:\s*/i, '').trim();
  if (!normalized) return [];

  const paragraphs = normalized.split(/\n+/).map(normalizeText).filter(Boolean);
  return paragraphs.flatMap((paragraph) => {
    const sentences = paragraph
      .split(/(?<=[.!?])\s+/)
      .map(normalizeText)
      .filter(Boolean);
    return splitLongUnit(sentences.join(' '));
  });
}

function splitAtClauses(text: string): string[] {
  return text
    .split(/(?<=[,;:])\s+/)
    .map(normalizeText)
    .filter(Boolean);
}

function splitSlideText(text: string): { headline: string; bodyText: string } {
  const cleanText = normalizeText(text);
  const sentenceMatch = /^(.+?[.!?])(?=\s|$)/.exec(cleanText);
  const firstSentence = sentenceMatch?.[1] ?? cleanText;
  const remainingText = normalizeText(cleanText.slice(firstSentence.length));

  let headline = firstSentence.replace(/[.!?]+$/, '');
  let bodyText = remainingText;

  if (headline.length > HEADLINE_MAX_LENGTH) {
    const [headlinePart, headlineRemainder] = splitAtSafeBoundary(
      headline,
      HEADLINE_MAX_LENGTH
    );
    headline = headlinePart;
    bodyText = normalizeText(`${headlineRemainder} ${bodyText}`);
  }

  return { headline, bodyText };
}

function fitsSlideText(text: string): boolean {
  const parts = splitSlideText(text);
  return (
    parts.headline.length <= HEADLINE_MAX_LENGTH &&
    parts.bodyText.length <= BODY_MAX_LENGTH
  );
}

function ensureMinimumUnits(units: string[]): string[] {
  if (units.length >= MIN_SLIDES) return units;

  const expanded = units.flatMap((unit) => {
    const clauses = splitAtClauses(unit);
    return clauses.length > 1 ? clauses : [unit];
  });

  if (expanded.length >= MIN_SLIDES) return expanded;

  const defaults = [
    'Pahami pesan utama sebelum menyusun visual.',
    'Gunakan satu ide kunci agar audiens mudah mengingatnya.',
    'Simpan dan bagikan konten ini untuk diterapkan.',
  ];
  return [...expanded, ...defaults].slice(0, MIN_SLIDES);
}

function packUnits(units: string[], targetCount: number): string[] {
  const packed = [...units];

  while (packed.length > targetCount) {
    let mergeIndex = -1;
    let shortestLength = Number.POSITIVE_INFINITY;

    for (let index = 0; index < packed.length - 1; index++) {
      const combinedLength = packed[index].length + packed[index + 1].length + 1;
      const combinedText = normalizeText(`${packed[index]} ${packed[index + 1]}`);
      if (
        combinedLength <= SLIDE_TEXT_MAX_LENGTH &&
        combinedLength < shortestLength &&
        fitsSlideText(combinedText)
      ) {
        shortestLength = combinedLength;
        mergeIndex = index;
      }
    }

    if (mergeIndex < 0) break;

    packed.splice(
      mergeIndex,
      2,
      normalizeText(`${packed[mergeIndex]} ${packed[mergeIndex + 1]}`)
    );
  }

  return packed;
}

function extractKeywords(text: string): string[] {
  const counts = new Map<string, number>();

  for (const rawWord of text.split(/\s+/)) {
    const word = rawWord.toLowerCase().replace(/[^a-z0-9\u00c0-\u024f]/gi, '');
    if (word.length < 5 || STOP_WORDS.has(word)) continue;
    counts.set(word, (counts.get(word) ?? 0) + 1);
  }

  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || b[0].length - a[0].length)
    .slice(0, 4)
    .map(([word]) => word);
}

function makeSlide(
  text: string,
  slideNumber: number,
  totalSlides: number,
  role: CarouselProject['slides'][number]['role']
): CarouselProject['slides'][number] {
  const cleanText = normalizeText(text);
  const { headline, bodyText: splitBodyText } = splitSlideText(cleanText);
  let bodyText = splitBodyText;

  if (!bodyText) {
    bodyText =
      role === 'hook'
        ? 'Geser untuk membaca poin-poin pentingnya secara berurutan.'
        : role === 'cta'
          ? 'Simpan postingan ini dan bagikan pendapatmu di kolom komentar!'
          : 'Terapkan langkah ini secara konsisten untuk hasil yang lebih maksimal.';
  }

  const duration = Math.max(
    6,
    Math.min(8, 6 + Math.round(cleanText.split(/\s+/).length / 18))
  );

  return {
    slideNumber,
    totalSlides,
    role,
    duration,
    headline,
    keywords: extractKeywords(cleanText),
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
    layoutVariant: 'classic',
  };
}

export function splitScriptLocally(
  input: string,
  options: LocalSplitterOptions = {}
): CarouselProject {
  const requestedCount = Math.max(
    MIN_SLIDES,
    Math.min(MAX_SLIDES, Math.round(options.slideCount ?? 5))
  );
  const paragraphCount = input
    .trim()
    .replace(/^buatkan isinya tentang:\s*/i, '')
    .split(/\n+/)
    .map(normalizeText)
    .filter(Boolean).length;
  const points = ensureMinimumUnits(splitParagraphs(input));
  let units: string[];

  if (paragraphCount >= 8 && points.length >= 4) {
    const middlePoints = points.slice(1, -1);
    const minPointSlides = Math.ceil(middlePoints.length / 4);
    const maxPointSlides = Math.floor(middlePoints.length / 2);
    const desiredSlideCount = Math.max(4, Math.min(6, requestedCount));
    const desiredPointSlides = Math.max(2, desiredSlideCount - 2);
    const pointSlideCount = Math.max(
      minPointSlides,
      Math.min(maxPointSlides, desiredPointSlides)
    );
    units = [
      points[0],
      ...packUnits(middlePoints, pointSlideCount),
      points[points.length - 1],
    ];
  } else {
    units = packUnits(points, requestedCount);
  }

  const slides = units.map((unit, index) => {
    const role: CarouselProject['slides'][number]['role'] =
      index === 0 ? 'hook' : index === units.length - 1 ? 'cta' : 'point';
    return makeSlide(unit, index + 1, units.length, role);
  });

  const project: CarouselProject = {
    aspectRatio: options.aspectRatio ?? '9:16',
    fps: 30,
    brand: {
      handle: '@akunmu',
      primaryColor: '#2563eb',
      accentColor: '#facc15',
      bgColor: '#f8fafc',
      fontStyle: 'modern_bold',
      ...options.brand,
    },
    character: { type: 'robot', offsetX: 0, offsetY: 0, ...options.character },
    audio: {
      enabled: true,
      includeSilentVersion: true,
      mood: 'ceria',
      ...options.audio,
    },
    slides,
  };

  return CarouselProjectSchema.parse(project);
}

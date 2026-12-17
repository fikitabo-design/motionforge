import type { CarouselProject, SlideSpec } from '../schema/carousel';
import { drawIcon } from './icons';

export const CAROUSEL_SIZES = {
  '9:16': { width: 1080, height: 1920 },
  '16:9': { width: 1920, height: 1080 },
} as const;

const imageCache = new Map<string, HTMLImageElement>();

function loadImage(src: string): Promise<HTMLImageElement> {
  const cached = imageCache.get(src);
  if (cached?.complete) return Promise.resolve(cached);
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      imageCache.set(src, image);
      resolve(image);
    };
    image.onerror = () => reject(new Error('Gambar tidak dapat dimuat'));
    image.src = src;
  });
}

export async function preloadCarouselImages(
  project: {
    brand: Pick<CarouselProject['brand'], 'logoDataUrl'>;
    character: Pick<CarouselProject['character'], 'type' | 'customImageUrl'>;
  }
): Promise<void> {
  const sources = [
    project.brand.logoDataUrl,
    project.character.type === 'custom' ? project.character.customImageUrl : undefined,
  ].filter((value): value is string => Boolean(value));
  await Promise.all(sources.map((src) => loadImage(src).catch(() => undefined)));
}

function roundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const availableWidth = Math.max(1, maxWidth);
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const parts: string[] = [];
    let part = '';
    for (const character of Array.from(word)) {
      if (part && ctx.measureText(`${part}${character}`).width > availableWidth) {
        parts.push(part);
        part = character;
      } else {
        part += character;
      }
    }
    if (part) parts.push(part);

    parts.forEach((wordPart, index) => {
      const separator = index === 0 && current ? ' ' : '';
      const candidate = `${current}${separator}${wordPart}`;
      if (current && ctx.measureText(candidate).width > availableWidth) {
        lines.push(current);
        current = wordPart;
      } else {
        current = candidate;
      }
      if (index < parts.length - 1) {
        lines.push(current);
        current = '';
      }
    });
  }
  if (current) lines.push(current);
  return lines;
}

interface TextLayout {
  fontSize: number;
  lineHeight: number;
  lines: string[];
  height: number;
}

function fitTextLayout(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxHeight: number,
  initialFontSize: number,
  fontWeight: number,
  fontFamily: string,
  minimumFontSize: number
): TextLayout {
  const lineHeight = 1.18;
  const safeHeight = Math.max(1, maxHeight);
  const sizes: number[] = [];
  for (let size = initialFontSize; size >= minimumFontSize; size -= 2) {
    sizes.push(size);
  }
  if (!sizes.includes(minimumFontSize)) sizes.push(minimumFontSize);

  for (const fontSize of sizes) {
    ctx.font = `${fontWeight} ${fontSize}px ${fontFamily}`;
    const lines = wrapText(ctx, text, maxWidth);
    const height = lines.length * fontSize * lineHeight;
    if (height <= safeHeight) {
      return { fontSize, lineHeight, lines, height };
    }
  }

  const fontSize = minimumFontSize;
  ctx.font = `${fontWeight} ${fontSize}px ${fontFamily}`;
  const lines = wrapText(ctx, text, maxWidth);
  return {
    fontSize,
    lineHeight,
    lines,
    height: lines.length * fontSize * lineHeight,
  };
}

function easeOutCubic(value: number) {
  const clamped = Math.max(0, Math.min(1, value));
  return 1 - Math.pow(1 - clamped, 3);
}

function easeOutBack(value: number) {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const clamped = Math.max(0, Math.min(1, value));
  return 1 + c3 * Math.pow(clamped - 1, 3) + c1 * Math.pow(clamped - 1, 2);
}

function parseHexColor(color: string): [number, number, number] | null {
  const hex = color.trim().replace(/^#/, '');
  if (/^[0-9a-f]{3}$/i.test(hex)) {
    return [
      parseInt(hex[0] + hex[0], 16),
      parseInt(hex[1] + hex[1], 16),
      parseInt(hex[2] + hex[2], 16),
    ];
  }
  if (/^[0-9a-f]{6}$/i.test(hex) || /^[0-9a-f]{8}$/i.test(hex)) {
    return [
      parseInt(hex.slice(0, 2), 16),
      parseInt(hex.slice(2, 4), 16),
      parseInt(hex.slice(4, 6), 16),
    ];
  }
  return null;
}

function getRelativeLuminance(color: string): number {
  const rgb = parseHexColor(color);
  if (!rgb) return 1;
  const channels = rgb.map((channel) => {
    const value = channel / 255;
    return value <= 0.03928
      ? value / 12.92
      : Math.pow((value + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function getAutoTextColor(backgroundColor: string): string {
  return getRelativeLuminance(backgroundColor) < 0.45 ? '#f8fafc' : '#0f172a';
}

function getContrastingTextColor(
  backgroundColor: string,
  preferredColor: string
): string {
  const backgroundLuminance = getRelativeLuminance(backgroundColor);
  const preferredLuminance = getRelativeLuminance(preferredColor);
  const contrast =
    (Math.max(backgroundLuminance, preferredLuminance) + 0.05) /
    (Math.min(backgroundLuminance, preferredLuminance) + 0.05);
  return contrast >= 4.5
    ? preferredColor
    : getAutoTextColor(backgroundColor);
}

function resolveTextColor(
  project: CarouselProject,
  slide: SlideSpec
): string {
  const slideTextColor = slide.textColor;
  if (slideTextColor === 'auto') {
    return getAutoTextColor(project.brand.bgColor);
  }
  if (slideTextColor) {
    return slideTextColor;
  }
  if (project.brand.textColor && project.brand.textColor !== 'auto') {
    return project.brand.textColor;
  }
  return getAutoTextColor(project.brand.bgColor);
}

function drawBackdrop(
  ctx: CanvasRenderingContext2D,
  project: CarouselProject,
  width: number,
  height: number,
  time: number
) {
  // Latar bersih terang dengan radial glow lembut di sudut
  ctx.fillStyle = project.brand.bgColor || '#f8faf9';
  ctx.fillRect(0, 0, width, height);

  const glow1 = ctx.createRadialGradient(width * 0.15, height * 0.15, 20, width * 0.15, height * 0.15, width * 0.65);
  glow1.addColorStop(0, `${project.brand.primaryColor}14`);
  glow1.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = glow1;
  ctx.fillRect(0, 0, width, height);

  const glow2 = ctx.createRadialGradient(width * 0.85, height * 0.78, 20, width * 0.85, height * 0.78, width * 0.6);
  glow2.addColorStop(0, `${project.brand.accentColor}1c`);
  glow2.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = glow2;
  ctx.fillRect(0, 0, width, height);

  // Partikel bokeh titik kecil mengambang
  const particles = [
    { x: 0.12, y: 0.24, r: 9, color: project.brand.accentColor, speed: 1.4 },
    { x: 0.88, y: 0.22, r: 7, color: project.brand.primaryColor, speed: 1.9 },
    { x: 0.08, y: 0.62, r: 10, color: project.brand.primaryColor, speed: 1.2 },
    { x: 0.91, y: 0.56, r: 8, color: project.brand.accentColor, speed: 1.6 },
    { x: 0.52, y: 0.86, r: 7, color: '#94a3b8', speed: 1.1 },
  ];
  for (const p of particles) {
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(width * p.x, height * p.y + Math.sin(time * p.speed + p.x * 10) * 12, p.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawHeaderAndFooter(
  ctx: CanvasRenderingContext2D,
  project: CarouselProject,
  slide: SlideSpec,
  width: number,
  height: number,
  textColor: string
) {
  const margin = Math.round(width * 0.075);
  const headerY = 78;

  ctx.save();
  // Logo brand di kiri atas
  if (project.brand.logoDataUrl) {
    const logo = imageCache.get(project.brand.logoDataUrl);
    if (logo) {
      ctx.save();
      roundedRect(ctx, margin, headerY - 34, 68, 68, 18);
      ctx.clip();
      ctx.drawImage(logo, margin, headerY - 34, 68, 68);
      ctx.restore();
    }
  } else {
    ctx.fillStyle = project.brand.primaryColor;
    roundedRect(ctx, margin, headerY - 32, 64, 64, 18);
    ctx.fill();
    ctx.fillStyle = getContrastingTextColor(project.brand.primaryColor, textColor);
    ctx.font = '800 32px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const initial = project.brand.handle.replace(/^@/, '').slice(0, 1).toUpperCase() || 'W';
    ctx.fillText(initial, margin + 32, headerY + 2);
  }

  // Pil indikator nomor slide (mis. 1/3) di kanan atas
  const pillW = 96;
  const pillH = 48;
  ctx.fillStyle = `${project.brand.primaryColor}14`;
  roundedRect(ctx, width - margin - pillW, headerY - pillH / 2, pillW, pillH, 24);
  ctx.fill();
  ctx.fillStyle = textColor;
  ctx.font = '800 26px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${slide.slideNumber}/${slide.totalSlides}`, width - margin - pillW / 2, headerY + 1);

  // Garis pemisah & footer @handle di bawah
  const footerY = height - 64;
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.08)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(margin, footerY - 34);
  ctx.lineTo(width - margin, footerY - 34);
  ctx.stroke();

  ctx.fillStyle = textColor;
  ctx.globalAlpha = 0.72;
  ctx.font = '600 24px Inter, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(project.brand.handle || '@akunmu', margin, footerY);
  ctx.restore();
}

function drawWashiTape(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, angleRad: number, color: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angleRad);
  ctx.globalAlpha = 0.65;
  ctx.fillStyle = color;
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.restore();
}

function drawTapedCard(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  angleRad: number,
  tapeColor: string,
  progress: number
) {
  const eased = easeOutBack(progress);
  ctx.save();
  ctx.globalAlpha = Math.min(1, progress * 1.6);
  ctx.translate(x + w / 2, y + h / 2 + (1 - eased) * 28);
  ctx.rotate(angleRad);
  ctx.scale(0.95 + 0.05 * eased, 0.95 + 0.05 * eased);

  // Bayangan kartu editorial
  ctx.shadowColor = 'rgba(15, 23, 42, 0.07)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 10;
  ctx.fillStyle = '#ffffff';
  roundedRect(ctx, -w / 2, -h / 2, w, h, 24);
  ctx.fill();

  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.07)';
  ctx.lineWidth = 2;
  roundedRect(ctx, -w / 2, -h / 2, w, h, 24);
  ctx.stroke();

  // Selotip hijau/warna utama transparan di tengah atas kartu
  drawWashiTape(ctx, 0, -h / 2, 118, 28, -0.04, tapeColor);
  ctx.restore();
}

function drawTextWithHighlighter(
  ctx: CanvasRenderingContext2D,
  text: string,
  keywords: string[],
  startX: number,
  startY: number,
  maxWidth: number,
  fontSize: number,
  fontFamily: string,
  accentColor: string,
  textColor: string,
  timeInSeconds: number,
  revealWindow: number,
  lineHeightMultiplier: number,
  centerAlign = false
): number {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) return startY;

  const visibleCount = Math.min(words.length, Math.floor((timeInSeconds / Math.max(0.5, revealWindow)) * words.length) + 1);
  const visibleText = words.slice(0, visibleCount).join(' ');

  ctx.font = fontFamily;
  ctx.textBaseline = 'top';
  ctx.textAlign = centerAlign ? 'center' : 'left';

  const lines = wrapText(ctx, visibleText, maxWidth);
  const lineHeight = fontSize * lineHeightMultiplier;
  let y = startY;

  for (let lineIdx = 0; lineIdx < lines.length; lineIdx++) {
    const line = lines[lineIdx];
    const lineWords = line.split(/\s+/);
    const totalLineWidth = ctx.measureText(line).width;
    let x = centerAlign ? startX - totalLineWidth / 2 : startX;

    for (let wIdx = 0; wIdx < lineWords.length; wIdx++) {
      const word = lineWords[wIdx];
      const normalized = word.toLowerCase().replace(/[^a-z0-9À-ÿ]/gi, '');
      const isKeyword =
        normalized.length >= 3 &&
        keywords.some((kw) => {
          const cleanKw = kw.toLowerCase().replace(/[^a-z0-9À-ÿ]/gi, '');
          return cleanKw.length >= 3 && (normalized.includes(cleanKw) || cleanKw.includes(normalized));
        });

      const wordWidth = ctx.measureText(word).width;
      if (isKeyword) {
        const wordIndex = lines
          .slice(0, lineIdx)
          .reduce((count, previousLine) => count + previousLine.split(/\s+/).length, 0) + wIdx;
        const wordAppearTime =
          (wordIndex / Math.max(1, words.length - 1)) * revealWindow;
        const sweep = easeOutCubic((timeInSeconds - wordAppearTime) * 3.2);
        if (sweep > 0.02) {
          ctx.save();
          ctx.fillStyle = accentColor;
          roundedRect(ctx, x - 8, y + fontSize * 0.16, (wordWidth + 16) * sweep, fontSize * 0.84, 10);
          ctx.fill();
          ctx.restore();
        }
      }

      ctx.fillStyle = isKeyword
        ? getContrastingTextColor(accentColor, textColor)
        : textColor;
      ctx.fillText(word, centerAlign ? x + wordWidth / 2 : x, y);
      x += wordWidth + ctx.measureText(' ').width;
    }
    y += lineHeight;
  }

  return y;
}

function drawFloatingMascot(
  ctx: CanvasRenderingContext2D,
  project: CarouselProject,
  width: number,
  height: number,
  slide: SlideSpec,
  time: number
) {
  if (project.character.type === 'none') return;

  const entrance = easeOutCubic(time / 0.6);
  const exit = easeOutCubic((time - (slide.duration - 0.6)) / 0.6);
  const presence = Math.min(entrance, 1 - exit);
  const restX = width / 2;
  const restY = height * 0.72;
  const offsetX = Math.max(-300, Math.min(300, project.character.offsetX ?? 0));
  const offsetY = Math.max(-300, Math.min(300, project.character.offsetY ?? 0));

  const x = restX + offsetX;
  const hoverY = restY + offsetY + Math.sin(time * 2.6) * 9;
  const tilt = Math.sin(time * 1.8) * 0.04;

  ctx.save();
  ctx.translate(x, hoverY);
  ctx.rotate(tilt);
  ctx.globalAlpha *= presence;
  const entranceScale = 0.82 + 0.18 * presence;
  ctx.scale(entranceScale, entranceScale);

  if (project.character.type === 'custom' && project.character.customImageUrl) {
    const image = imageCache.get(project.character.customImageUrl);
    if (image) {
      ctx.drawImage(image, -110, -110, 220, 220);
      ctx.restore();
      return;
    }
  }

  // Maskot Robot-Kucing Melayang (tanpa sendi kaki agar gerak mulus 100%)
  const scale = slide.role === 'point' ? 0.68 : 0.86;
  ctx.scale(scale, scale);

  // Bayangan melayang di bawah maskot
  ctx.fillStyle = 'rgba(15, 23, 42, 0.1)';
  ctx.beginPath();
  ctx.ellipse(0, 128, 54 - Math.sin(time * 2.6) * 6, 12, 0, 0, Math.PI * 2);
  ctx.fill();

  // Ekor melengkung halus
  ctx.strokeStyle = project.brand.primaryColor;
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-45, 55);
  ctx.quadraticCurveTo(-92, 35 + Math.sin(time * 3.5) * 14, -84, -5);
  ctx.stroke();

  // Badan Kapsul Melayang
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = project.brand.primaryColor;
  ctx.lineWidth = 8;
  roundedRect(ctx, -46, 22, 92, 74, 36);
  ctx.fill();
  ctx.stroke();

  // Inti energi di dada
  ctx.fillStyle = project.brand.accentColor;
  ctx.beginPath();
  ctx.arc(0, 56, 14, 0, Math.PI * 2);
  ctx.fill();

  // Kepala & Telinga Kucing Robot
  ctx.fillStyle = '#ffffff';
  roundedRect(ctx, -64, -74, 128, 102, 42);
  ctx.fill();
  ctx.stroke();

  // Telinga kiri & kanan
  ctx.fillStyle = project.brand.primaryColor;
  ctx.beginPath();
  ctx.moveTo(-48, -66);
  ctx.lineTo(-34, -104);
  ctx.lineTo(-14, -72);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(48, -66);
  ctx.lineTo(34, -104);
  ctx.lineTo(14, -72);
  ctx.closePath();
  ctx.fill();

  // Visor Wajah Gelap & Mata Ekspresif
  ctx.fillStyle = '#0f172a';
  roundedRect(ctx, -46, -48, 92, 54, 22);
  ctx.fill();

  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.arc(-20, -22, 9, 0, Math.PI * 2);
  ctx.arc(20, -22, 9, 0, Math.PI * 2);
  ctx.fill();

  // Senyum ramah
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, -14, 11, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();

  ctx.restore();
}

function getPointItems(slide: SlideSpec): string[] {
  const rawSegments = slide.bodyText
    .split(/(?<=[.!?;])\s+/)
    .map((segment) => segment.trim())
    .filter(Boolean);
  const bodySegments =
    rawSegments.length > 3
      ? Array.from({ length: 3 }, (_, index) =>
          rawSegments
            .slice(
              Math.floor((index * rawSegments.length) / 3),
              Math.floor(((index + 1) * rawSegments.length) / 3)
            )
            .join(' ')
        )
      : rawSegments;
  return [slide.headline, ...bodySegments].slice(0, 4);
}

function getPointNumberOffset(slides: SlideSpec[], slideIndex: number): number {
  return slides.slice(0, slideIndex).reduce(
    (offset, slide) => offset + (slide.role === 'point' ? getPointItems(slide).length : 0),
    0
  );
}

type LayoutVariant = NonNullable<CarouselProject['slides'][number]['layoutVariant']>;

interface PointLayoutOptions {
  ctx: CanvasRenderingContext2D;
  project: CarouselProject;
  slide: SlideSpec;
  textColor: string;
  width: number;
  height: number;
  time: number;
  items: string[];
  pointNumberOffset: number;
}

type PointLayoutRenderer = (options: PointLayoutOptions) => void;

function getMoodProgress(
  time: number,
  delay: number,
  mood: CarouselProject['audio']['mood']
): number {
  const speed =
    mood === 'semangat' ? 3.6 : mood === 'serius' ? 4.4 : mood === 'tenang' ? 1.6 : 2.2;
  const raw = Math.min(1, Math.max(0, (time - delay) * speed));
  if (mood === 'semangat') return easeOutBack(raw);
  if (mood === 'serius') return raw * raw * raw;
  return easeOutCubic(raw);
}

function applyMoodAnimation(
  ctx: CanvasRenderingContext2D,
  progress: number,
  mood: CarouselProject['audio']['mood'],
  x: number,
  y: number
) {
  ctx.globalAlpha *= Math.min(1, Math.max(0, progress));
  if (mood === 'semangat') {
    ctx.translate(x, y);
    ctx.scale(Math.max(0.01, progress), Math.max(0.01, progress));
    ctx.translate(-x, -y);
  } else if (mood === 'tenang') {
    ctx.translate(0, (1 - progress) * 24);
  } else if (mood === 'serius') {
    ctx.translate(x, y);
    ctx.scale(Math.max(0.01, progress), 1);
    ctx.translate(-x, -y);
  }
}

function drawPointText(
  ctx: CanvasRenderingContext2D,
  text: string,
  keywords: string[],
  x: number,
  y: number,
  maxWidth: number,
  maxHeight: number,
  initialFontSize: number,
  fontWeight: number,
  fontFamily: string,
  accentColor: string,
  textColor: string,
  time: number,
  revealWindow: number,
  centerAlign = false
) {
  const layout = fitTextLayout(
    ctx,
    text,
    maxWidth,
    maxHeight,
    initialFontSize,
    fontWeight,
    fontFamily,
    22
  );
  drawTextWithHighlighter(
    ctx,
    text,
    keywords,
    x,
    y,
    maxWidth,
    layout.fontSize,
    `${fontWeight} ${layout.fontSize}px ${fontFamily}`,
    accentColor,
    textColor,
    time,
    revealWindow,
    layout.lineHeight,
    centerAlign
  );
}

function renderClassicLayout({
  ctx,
  project,
  slide,
  textColor,
  width,
  height,
  time,
  items,
  pointNumberOffset,
}: PointLayoutOptions) {
  const contentX = Math.round(width * 0.05);
  const contentW = width - contentX * 2;
  const contentTop = Math.round(height * 0.14);
  const contentBottom = height - 140;
  const availableH = contentBottom - contentTop;
  const columns = project.aspectRatio === '16:9' ? Math.min(items.length, 2) : 1;
  const rows = Math.ceil(items.length / columns);
  const cardGapY = Math.max(18, Math.min(28, Math.round(height * 0.018)));
  const cardGapX = columns === 2 ? 32 : 0;
  const cardW = (contentW - cardGapX * (columns - 1)) / columns;
  const gridHeight =
    project.aspectRatio === '16:9' && rows === 1
      ? Math.min(availableH, Math.round(height * 0.56))
      : availableH;
  const cardH = Math.floor((gridHeight - cardGapY * (rows - 1)) / rows);
  const groupHeight = cardH * rows + cardGapY * (rows - 1);
  const startY = contentTop + Math.floor((availableH - groupHeight) / 2);

  items.forEach((itemText, index) => {
    const progress = getMoodProgress(time, index * 0.25, project.audio.mood);
    if (progress <= 0.01) return;
    const column = index % columns;
    const row = Math.floor(index / columns);
    const isUnpairedLastCard =
      columns === 2 && index === items.length - 1 && items.length % 2 === 1;
    const cardX = isUnpairedLastCard
      ? (width - cardW) / 2
      : contentX +
        (columns === 1 && project.aspectRatio === '16:9'
          ? (contentW - cardW) / 2
          : column * (cardW + cardGapX));
    const cardY = startY + row * (cardH + cardGapY);
    const tilt = index % 2 === 0 ? -0.014 : 0.014;

    ctx.save();
    applyMoodAnimation(ctx, progress, project.audio.mood, cardX + cardW / 2, cardY + cardH / 2);
    drawTapedCard(ctx, cardX, cardY, cardW, cardH, tilt, project.brand.primaryColor, progress);
    drawIcon(
      ctx,
      slide.icon ?? 'sparkles',
      cardX + cardW - 48,
      cardY + 46,
      28,
      project.brand.accentColor,
      3
    );

    const pointNumber = pointNumberOffset + index + 1;
    const badgeX = cardX + 56;
    const badgeY = cardY + cardH / 2;
    const badgeBackground =
      index === 1 ? project.brand.accentColor : `${project.brand.primaryColor}20`;
    ctx.fillStyle = badgeBackground;
    ctx.beginPath();
    ctx.arc(badgeX, badgeY, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = getContrastingTextColor(badgeBackground, textColor);
    ctx.font = '800 30px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${pointNumber}`, badgeX, badgeY + 1);

    drawPointText(
      ctx,
      itemText,
      slide.keywords,
      cardX + 108,
      cardY + Math.max(22, (cardH - 44) / 2),
      cardW - 148,
      cardH - 44,
      items.length === 1 ? 40 : 34,
      700,
      '"Plus Jakarta Sans", Inter, sans-serif',
      project.brand.accentColor,
      textColor,
      Math.max(0, time - index * 0.25),
      index === 0
        ? slide.duration * 0.35
        : Math.max(0.5, slide.duration * 0.65 - index * 0.25)
    );
    ctx.restore();
  });
}

function renderSplitCardLayout({
  ctx,
  project,
  slide,
  textColor,
  width,
  height,
  time,
  items,
  pointNumberOffset,
}: PointLayoutOptions) {
  const contentX = Math.round(width * 0.05);
  const contentW = width - contentX * 2;
  const contentTop = Math.round(height * 0.14);
  const contentBottom = height - 140;
  const availableH = contentBottom - contentTop;
  const columns = project.aspectRatio === '16:9' ? Math.min(items.length, 2) : 1;
  const rows = Math.ceil(items.length / columns);
  const gap = Math.max(20, Math.round(height * 0.02));
  const cardW = (contentW - gap * (columns - 1)) / columns;
  const cardH = Math.floor((availableH - gap * (rows - 1)) / rows);
  const startY = contentTop + Math.max(0, (availableH - (cardH * rows + gap * (rows - 1))) / 2);
  const portrait = project.aspectRatio === '9:16';

  items.forEach((itemText, index) => {
    const progress = getMoodProgress(time, index * 0.22, project.audio.mood);
    if (progress <= 0.01) return;
    const cardX = contentX + (index % columns) * (cardW + gap);
    const cardY = startY + Math.floor(index / columns) * (cardH + gap);
    ctx.save();
    applyMoodAnimation(ctx, progress, project.audio.mood, cardX + cardW / 2, cardY + cardH / 2);
    ctx.fillStyle = getContrastingTextColor(project.brand.primaryColor, textColor);
    roundedRect(ctx, cardX, cardY, cardW, cardH, 24);
    ctx.fill();
    ctx.fillStyle = project.brand.primaryColor;
    if (portrait) {
      roundedRect(ctx, cardX, cardY, cardW, cardH * 0.34, 24);
      ctx.fill();
    } else {
      roundedRect(ctx, cardX, cardY, cardW * 0.36, cardH, 24);
      ctx.fill();
    }

    const iconX = portrait ? cardX + cardW / 2 : cardX + cardW * 0.18;
    const iconY = portrait ? cardY + cardH * 0.17 : cardY + cardH / 2;
    drawIcon(ctx, slide.icon ?? 'sparkles', iconX, iconY, portrait ? 64 : 82, '#ffffff', 5);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 26px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${pointNumberOffset + index + 1}`, iconX, iconY + (portrait ? 52 : 72));

    const textX = portrait ? cardX + 38 : cardX + cardW * 0.42;
    const textY = portrait ? cardY + cardH * 0.39 : cardY + 34;
    const textW = portrait ? cardW - 76 : cardW * 0.54;
    const textH = portrait ? cardH * 0.56 : cardH - 68;
    drawPointText(
      ctx,
      itemText,
      slide.keywords,
      textX,
      textY,
      textW,
      textH,
      34,
      700,
      '"Plus Jakarta Sans", Inter, sans-serif',
      project.brand.accentColor,
      textColor,
      Math.max(0, time - index * 0.22),
      slide.duration * 0.55
    );
    ctx.restore();
  });
}

function renderMinimalQuoteLayout({
  ctx,
  project,
  slide,
  textColor,
  width,
  height,
  time,
  items,
}: PointLayoutOptions) {
  const contentX = Math.round(width * 0.1);
  const contentW = width - contentX * 2;
  const contentTop = Math.round(height * 0.14);
  const contentBottom = height - 140;
  const availableH = contentBottom - contentTop;
  const gap = Math.max(26, Math.round(height * 0.025));
  const rowH = Math.floor((availableH - gap * (items.length - 1)) / items.length);
  const startY = contentTop + Math.max(0, (availableH - (rowH * items.length + gap * (items.length - 1))) / 2);

  items.forEach((itemText, index) => {
    const progress = getMoodProgress(time, index * 0.18, project.audio.mood);
    if (progress <= 0.01) return;
    const rowY = startY + index * (rowH + gap);
    ctx.save();
    applyMoodAnimation(ctx, progress, project.audio.mood, contentX + contentW / 2, rowY + rowH / 2);
    ctx.fillStyle = project.brand.primaryColor;
    ctx.fillRect(contentX, rowY + 10, 8, rowH - 20);
    ctx.fillStyle = project.brand.accentColor;
    ctx.globalAlpha *= 0.35;
    ctx.font = '800 96px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('“', contentX + 28, rowY);
    ctx.globalAlpha /= 0.35;
    drawIcon(ctx, slide.icon ?? 'sparkles', contentX + contentW - 36, rowY + 38, 32, project.brand.accentColor, 3);
    drawPointText(
      ctx,
      itemText,
      slide.keywords,
      contentX + 96,
      rowY + 20,
      contentW - 150,
      rowH - 40,
      38,
      700,
      '"Plus Jakarta Sans", Inter, sans-serif',
      project.brand.accentColor,
      textColor,
      Math.max(0, time - index * 0.18),
      slide.duration * 0.6
    );
    ctx.restore();
  });
}

function renderStatFocusLayout({
  ctx,
  project,
  slide,
  textColor,
  width,
  height,
  time,
  items,
  pointNumberOffset,
}: PointLayoutOptions) {
  const contentX = Math.round(width * 0.07);
  const contentW = width - contentX * 2;
  const contentTop = Math.round(height * 0.14);
  const contentBottom = height - 140;
  const availableH = contentBottom - contentTop;
  const gap = Math.max(24, Math.round(height * 0.022));
  const rowH = Math.floor((availableH - gap * (items.length - 1)) / items.length);
  const startY = contentTop + Math.max(0, (availableH - (rowH * items.length + gap * (items.length - 1))) / 2);

  items.forEach((itemText, index) => {
    const progress = getMoodProgress(time, index * 0.2, project.audio.mood);
    if (progress <= 0.01) return;
    const rowY = startY + index * (rowH + gap);
    ctx.save();
    applyMoodAnimation(ctx, progress, project.audio.mood, contentX + contentW / 2, rowY + rowH / 2);
    ctx.fillStyle = textColor;
    ctx.globalAlpha *= 0.12;
    ctx.font = '800 170px Inter, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${pointNumberOffset + index + 1}`, contentX, rowY + rowH / 2);
    ctx.globalAlpha /= 0.12;
    ctx.fillStyle = project.brand.accentColor;
    ctx.fillRect(contentX + 10, rowY + 18, 10, rowH - 36);
    const accentRight = contentX + 20;
    const textX = accentRight + 40;
    const iconX = contentX + contentW - 42;
    const textMaxWidth = Math.max(1, iconX - textX - 54);
    drawPointText(
      ctx,
      itemText,
      slide.keywords,
      textX,
      rowY + 20,
      textMaxWidth,
      rowH - 40,
      40,
      800,
      '"Plus Jakarta Sans", Inter, sans-serif',
      project.brand.accentColor,
      textColor,
      Math.max(0, time - index * 0.2),
      slide.duration * 0.55
    );
    drawIcon(ctx, slide.icon ?? 'sparkles', iconX, rowY + 42, 32, project.brand.accentColor, 3);
    ctx.restore();
  });
}

function renderChecklistLayout({
  ctx,
  project,
  slide,
  textColor,
  width,
  height,
  time,
  items,
}: PointLayoutOptions) {
  const contentX = Math.round(width * 0.08);
  const contentW = width - contentX * 2;
  const contentTop = Math.round(height * 0.14);
  const contentBottom = height - 140;
  const availableH = contentBottom - contentTop;
  const gap = Math.max(22, Math.round(height * 0.018));
  const rowH = Math.floor((availableH - gap * (items.length - 1)) / items.length);
  const startY = contentTop + Math.max(0, (availableH - (rowH * items.length + gap * (items.length - 1))) / 2);

  items.forEach((itemText, index) => {
    const progress = getMoodProgress(time, index * 0.18, project.audio.mood);
    if (progress <= 0.01) return;
    const rowY = startY + index * (rowH + gap);
    ctx.save();
    applyMoodAnimation(ctx, progress, project.audio.mood, contentX + contentW / 2, rowY + rowH / 2);
    drawIcon(ctx, 'check_circle', contentX + 32, rowY + rowH / 2, 42, project.brand.primaryColor, 4);
    drawPointText(
      ctx,
      itemText,
      slide.keywords,
      contentX + 78,
      rowY + 12,
      contentW - 130,
      rowH - 24,
      36,
      700,
      '"Plus Jakarta Sans", Inter, sans-serif',
      project.brand.accentColor,
      textColor,
      Math.max(0, time - index * 0.18),
      slide.duration * 0.55
    );
    drawIcon(ctx, slide.icon ?? 'sparkles', contentX + contentW - 28, rowY + rowH / 2, 26, project.brand.accentColor, 3);
    ctx.restore();
  });
}

const POINT_LAYOUT_RENDERERS: Record<LayoutVariant, PointLayoutRenderer> = {
  classic: renderClassicLayout,
  split_card: renderSplitCardLayout,
  minimal_quote: renderMinimalQuoteLayout,
  stat_focus: renderStatFocusLayout,
  checklist: renderChecklistLayout,
};

function renderPointLayout(options: PointLayoutOptions) {
  const variant = options.slide.layoutVariant ?? 'classic';
  const renderer = POINT_LAYOUT_RENDERERS[variant] ?? POINT_LAYOUT_RENDERERS.classic;
  renderer(options);
}

export function renderSlideAtTime(
  ctx: CanvasRenderingContext2D,
  project: CarouselProject,
  slideIndex: number,
  timeInSeconds: number
): void {
  const slide = project.slides[slideIndex];
  if (!slide) return;
  const textColor = resolveTextColor(project, slide);
  const { width, height } = CAROUSEL_SIZES[project.aspectRatio];
  const isLandscape = project.aspectRatio === '16:9';
  const shouldRenderMascot =
    slideIndex === 0 || slideIndex === project.slides.length - 1;

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, width, height);

  drawBackdrop(ctx, project, width, height, timeInSeconds);
  drawHeaderAndFooter(ctx, project, slide, width, height, textColor);

  if (slide.role === 'hook') {
    const hasVisibleMascot = shouldRenderMascot && project.character.type !== 'none';
    const textWidth = width * (isLandscape ? 0.75 : 0.82);
    const contentTop = Math.round(height * 0.14);
    const contentBottom = hasVisibleMascot
      ? Math.round(height * 0.72 - 170)
      : height - 145;
    const availableHeight = Math.max(1, contentBottom - contentTop);
    const textGap = slide.bodyText ? 18 : 0;
    const titleMaxHeight = slide.bodyText ? availableHeight * 0.62 : availableHeight;
    const titleSize = isLandscape ? 68 : 84;
    const titleFontFamily =
      project.brand.fontStyle === 'playful'
        ? '"Comic Sans MS", "Plus Jakarta Sans", cursive, sans-serif'
        : '"Plus Jakarta Sans", Inter, sans-serif';
    const titleLayout = fitTextLayout(
      ctx,
      slide.headline,
      textWidth,
      titleMaxHeight,
      titleSize,
      800,
      titleFontFamily,
      28
    );
    const bodyFontFamily = 'Inter, sans-serif';
    const bodyMaxHeight = Math.max(
      1,
      availableHeight - titleLayout.height - textGap
    );
    const bodyLayout = slide.bodyText
      ? fitTextLayout(
        ctx,
        slide.bodyText,
        textWidth,
        bodyMaxHeight,
        34,
        600,
        bodyFontFamily,
        24
      )
      : null;
    const textBlockHeight =
      titleLayout.height + (bodyLayout ? textGap + bodyLayout.height : 0);
    const textBlockY =
      contentTop + Math.max(0, (availableHeight - textBlockHeight) / 2);

    drawTextWithHighlighter(
      ctx,
      slide.headline,
      slide.keywords,
      width / 2,
      textBlockY,
      textWidth,
      titleLayout.fontSize,
      `800 ${titleLayout.fontSize}px ${titleFontFamily}`,
      project.brand.accentColor,
      textColor,
      timeInSeconds,
      slide.duration * 0.35,
      titleLayout.lineHeight,
      true
    );

    if (slide.bodyText && bodyLayout) {
      const bodyY = textBlockY + titleLayout.height + textGap;
      drawTextWithHighlighter(
        ctx,
        slide.bodyText,
        slide.keywords,
        width / 2,
        bodyY,
        textWidth,
        bodyLayout.fontSize,
        `600 ${bodyLayout.fontSize}px ${bodyFontFamily}`,
        project.brand.accentColor,
        textColor,
        timeInSeconds,
        slide.duration * 0.65,
        bodyLayout.lineHeight,
        true
      );
    }

    if (shouldRenderMascot) {
      drawFloatingMascot(ctx, project, width, height, slide, timeInSeconds);
    }
    return;
  }

  if (slide.role === 'cta') {
    const hasVisibleMascot = shouldRenderMascot && project.character.type !== 'none';
    const cardW = Math.round(width * (isLandscape ? 0.75 : 0.82));
    const cardX = (width - cardW) / 2;
    const contentTop = Math.round(height * 0.12);
    const contentBottom = hasVisibleMascot ? Math.round(height * 0.72 - 135) : height - 145;
    const availableHeight = Math.max(1, contentBottom - contentTop);
    const actionsHeight = 112;
    const actionGap = 24;
    const followGap = 16;
    const followHeight = 56;
    const afterCardHeight = actionGap + actionsHeight + followGap + followHeight;
    const maxCardH = Math.max(
      1,
      Math.min(height * 0.42, availableHeight - afterCardHeight)
    );
    const cardPaddingTop = 28;
    const cardPaddingBottom = 24;
    const cardContentGap = 14;
    const textWidth = cardW - 72;
    const headlineFontFamily = '"Plus Jakarta Sans", Inter, sans-serif';
    const headlineLayout = fitTextLayout(
      ctx,
      slide.headline,
      textWidth,
      slide.bodyText ? maxCardH * 0.5 : maxCardH,
      48,
      800,
      headlineFontFamily,
      24
    );
    const bodyMaxHeight = Math.max(
      1,
      maxCardH -
        cardPaddingTop -
        headlineLayout.height -
        cardContentGap -
        cardPaddingBottom
    );
    const bodyFontFamily = 'Inter, sans-serif';
    const bodyLayout = slide.bodyText
      ? fitTextLayout(
          ctx,
          slide.bodyText,
          textWidth,
          bodyMaxHeight,
          30,
          500,
          bodyFontFamily,
          24
        )
      : null;
    const textBlockH =
      cardPaddingTop +
      headlineLayout.height +
      (bodyLayout ? cardContentGap + bodyLayout.height : 0) +
      cardPaddingBottom;
    const cardH = Math.max(Math.round(height * 0.22), textBlockH);
    const textBlockOffsetY = (cardH - textBlockH) / 2;
    const groupHeight = cardH + afterCardHeight;
    const cardY =
      contentTop + Math.max(0, (availableHeight - groupHeight) / 2);

    drawTapedCard(ctx, cardX, cardY, cardW, cardH, -0.012, project.brand.primaryColor, timeInSeconds * 1.8);

    drawTextWithHighlighter(
      ctx,
      slide.headline,
      slide.keywords,
      width / 2,
      cardY + textBlockOffsetY + cardPaddingTop,
      textWidth,
      headlineLayout.fontSize,
      `800 ${headlineLayout.fontSize}px ${headlineFontFamily}`,
      project.brand.accentColor,
      textColor,
      timeInSeconds,
      slide.duration * 0.35,
      headlineLayout.lineHeight,
      true
    );

    if (slide.bodyText && bodyLayout) {
      const bodyY =
        cardY + textBlockOffsetY + cardPaddingTop + headlineLayout.height + cardContentGap;
      drawTextWithHighlighter(
        ctx,
        slide.bodyText,
        slide.keywords,
        width / 2,
        bodyY,
        textWidth,
        bodyLayout.fontSize,
        `500 ${bodyLayout.fontSize}px ${bodyFontFamily}`,
        project.brand.accentColor,
        textColor,
        timeInSeconds,
        slide.duration * 0.65,
        bodyLayout.lineHeight,
        true
      );
    }

    // Dua kartu aksi kecil: Simpan & Bagikan
    const actionY = cardY + cardH + actionGap;
    const actions = [
      { label: 'Simpan', icon: '★', x: width / 2 - 90, delay: 1.5 },
      { label: 'Bagikan', icon: '↗', x: width / 2 + 90, delay: 1.8 },
    ];
    for (const act of actions) {
      const p = easeOutBack((timeInSeconds - act.delay) * 2.2);
      if (p <= 0.01) continue;
      ctx.save();
      ctx.translate(act.x, actionY + 56);
      ctx.scale(p, p);
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = 'rgba(15, 23, 42, 0.08)';
      ctx.shadowBlur = 16;
      roundedRect(ctx, -78, -56, 156, 112, 22);
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.fillStyle = project.brand.primaryColor;
      ctx.font = '800 34px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(act.icon, 0, -14);

      ctx.fillStyle = getContrastingTextColor('#ffffff', textColor);
      ctx.font = '700 24px Inter, sans-serif';
      ctx.fillText(act.label, 0, 26);
      ctx.restore();
    }

    const pillP = easeOutBack((timeInSeconds - 2.1) * 2.2);
    const pillY = actionY + actionsHeight + followGap + followHeight / 2;
    if (pillP > 0.01) {
      ctx.save();
      ctx.translate(width / 2, pillY);
      ctx.scale(pillP, pillP);
      const pillLabel = `+ Ikuti ${project.brand.handle || '@akunmu'}`;
      const maxPillWidth = width * (isLandscape ? 0.75 : 0.82);
      const maxPillTextWidth = maxPillWidth - 64;
      let pillFontSize = 26;
      ctx.font = `700 ${pillFontSize}px Inter, sans-serif`;
      const pillTextWidth = ctx.measureText(pillLabel).width;
      if (pillTextWidth > maxPillTextWidth) {
        pillFontSize = Math.max(18, (pillFontSize * maxPillTextWidth) / pillTextWidth);
        ctx.font = `700 ${pillFontSize}px Inter, sans-serif`;
      }
      const pw = Math.min(maxPillWidth, Math.max(280, ctx.measureText(pillLabel).width + 64));
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = 'rgba(15, 23, 42, 0.08)';
      ctx.shadowBlur = 16;
      roundedRect(ctx, -pw / 2, -28, pw, 56, 28);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = `${project.brand.primaryColor}40`;
      ctx.lineWidth = 2;
      roundedRect(ctx, -pw / 2, -28, pw, 56, 28);
      ctx.stroke();

      ctx.fillStyle = getContrastingTextColor('#ffffff', textColor);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(pillLabel, 0, 1);
      ctx.restore();
    }

    if (shouldRenderMascot) {
      drawFloatingMascot(ctx, project, width, height, slide, timeInSeconds);
    }
    return;
  }

  renderPointLayout({
    ctx,
    project,
    slide,
    textColor,
    width,
    height,
    time: timeInSeconds,
    items: getPointItems(slide),
    pointNumberOffset: getPointNumberOffset(project.slides, slideIndex),
  });

  if (shouldRenderMascot) {
    drawFloatingMascot(ctx, project, width, height, slide, timeInSeconds);
  }
}

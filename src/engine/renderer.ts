import type { CarouselProject, SlideSpec } from '../schema/carousel';

export const CAROUSEL_SIZES = {
  '4:5': { width: 1080, height: 1350 },
  '9:16': { width: 1080, height: 1920 },
  '1:1': { width: 1080, height: 1080 },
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
    project.character.type === 'custom_image' ? project.character.customImageUrl : undefined,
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
  maxWidth: number,
  maxLines?: number
): string[] {
  const lines: string[] = [];
  let current = '';
  for (const word of text.trim().split(/\s+/)) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
      if (maxLines && lines.length >= maxLines) break;
    } else {
      current = test;
    }
  }
  if (current && (!maxLines || lines.length < maxLines)) lines.push(current);
  return lines;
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
): { fontSize: number; lineHeight: number; lines: string[] } {
  let fontSize = initialFontSize;
  let lineHeight = 1.24;

  while (fontSize >= minimumFontSize) {
    ctx.font = `${fontWeight} ${fontSize}px ${fontFamily}`;
    const lines = wrapText(ctx, text, maxWidth);
    const totalHeight = lines.length * fontSize * lineHeight;
    if (totalHeight <= maxHeight) {
      return { fontSize, lineHeight, lines };
    }
    fontSize -= 2;
    lineHeight = Math.max(1.1, lineHeight - 0.01);
  }

  ctx.font = `${fontWeight} ${minimumFontSize}px ${fontFamily}`;
  return {
    fontSize: minimumFontSize,
    lineHeight,
    lines: wrapText(ctx, text, maxWidth),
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

function drawBackdrop(ctx: CanvasRenderingContext2D, project: CarouselProject, width: number, height: number, time: number) {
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

  // Siluet tanda tanya samar di latar belakang
  ctx.save();
  ctx.fillStyle = `${project.brand.primaryColor}08`;
  ctx.font = `900 ${Math.round(width * 0.62)}px "Plus Jakarta Sans", Inter, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('?', width * 0.72, height * 0.54 + Math.sin(time * 0.8) * 10);
  ctx.restore();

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
  height: number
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
    ctx.fillStyle = '#ffffff';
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
  ctx.fillStyle = project.brand.primaryColor;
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

  ctx.fillStyle = '#64748b';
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
  ctx.textAlign = 'left';

  const lines = wrapText(ctx, visibleText, maxWidth);
  const lineHeight = fontSize * lineHeightMultiplier;
  let y = startY;

  for (let lineIdx = 0; lineIdx < lines.length; lineIdx++) {
    const line = lines[lineIdx];
    const lineWords = line.split(/\s+/);
    const totalLineWidth = ctx.measureText(line).width;
    let x = centerAlign ? startX + (maxWidth - totalLineWidth) / 2 : startX;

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

      ctx.fillStyle = '#0f172a';
      ctx.fillText(word, x, y);
      x += wordWidth + ctx.measureText(' ').width;
    }
    y += lineHeight;
  }

  return y;
}

function drawQuestionBubbles(ctx: CanvasRenderingContext2D, project: CarouselProject, width: number, height: number, time: number) {
  const bubbles = [
    { x: width * 0.24, y: height * 0.62, r: 44, bg: project.brand.accentColor, fg: '#0f172a', delay: 1.0 },
    { x: width * 0.44, y: height * 0.56, r: 34, bg: '#ffffff', fg: project.brand.primaryColor, delay: 1.3 },
    { x: width * 0.62, y: height * 0.61, r: 48, bg: project.brand.primaryColor, fg: '#ffffff', delay: 1.6 },
  ];

  for (const b of bubbles) {
    const p = easeOutBack((time - b.delay) * 2.2);
    if (p <= 0.01) continue;
    ctx.save();
    const bob = Math.sin(time * 2.4 + b.delay * 3) * 8;
    ctx.translate(b.x, b.y + bob);
    ctx.scale(p, p);

    ctx.shadowColor = 'rgba(15, 23, 42, 0.12)';
    ctx.shadowBlur = 18;
    ctx.fillStyle = b.bg;
    ctx.beginPath();
    ctx.arc(0, 0, b.r, 0, Math.PI * 2);
    ctx.fill();

    // Ekor gelembung obrolan kecil
    ctx.beginPath();
    ctx.moveTo(-b.r * 0.3, b.r * 0.8);
    ctx.lineTo(-b.r * 0.65, b.r * 1.15);
    ctx.lineTo(b.r * 0.1, b.r * 0.92);
    ctx.closePath();
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.fillStyle = b.fg;
    ctx.font = `900 ${Math.round(b.r * 1.05)}px Inter, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', 0, 2);
    ctx.restore();
  }
}

function drawFloatingMascot(ctx: CanvasRenderingContext2D, project: CarouselProject, width: number, height: number, slide: SlideSpec, time: number) {
  if (project.character.type === 'none') return;

  // Masuk mulus dari luar kiri layar pada 0.9 detik pertama, melayang di tengah-bawah, dan keluar ke kanan pada 0.9 detik terakhir
  const enterProgress = easeOutCubic(time / 0.9);
  const exitProgress = easeOutCubic((time - (slide.duration - 0.9)) / 0.9);

  const restX = slide.role === 'hook' ? width * 0.48 : slide.role === 'cta' ? width * 0.5 : width * 0.5;
  const restY = slide.role === 'point' ? height * 0.83 : height * 0.77;

  let x = restX;
  if (time < 0.9) {
    x = -180 + (restX + 180) * enterProgress;
  } else if (time > slide.duration - 0.9) {
    x = restX + (width + 200 - restX) * exitProgress;
  }

  const hoverY = restY + Math.sin(time * 2.6) * 9;
  const tilt = Math.sin(time * 1.8) * 0.04;

  ctx.save();
  ctx.translate(x, hoverY);
  ctx.rotate(tilt);

  if (project.character.type === 'custom_image' && project.character.customImageUrl) {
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

export function renderSlideAtTime(
  ctx: CanvasRenderingContext2D,
  project: CarouselProject,
  slideIndex: number,
  timeInSeconds: number
): void {
  const slide = project.slides[slideIndex];
  if (!slide) return;
  const { width, height } = CAROUSEL_SIZES[project.aspectRatio];
  const margin = Math.round(width * 0.08);

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, width, height);

  drawBackdrop(ctx, project, width, height, timeInSeconds);
  drawHeaderAndFooter(ctx, project, slide, width, height);

  if (slide.role === 'hook') {
    // SLIDE 1 (HOOK): Judul besar dengan stabilo + gelembung tanya + maskot melayang
    const titleSize = width > 1000 ? 84 : 74;
    const titleFontFamily =
      project.brand.fontStyle === 'playful'
        ? '"Comic Sans MS", "Plus Jakarta Sans", cursive, sans-serif'
        : '"Plus Jakarta Sans", Inter, sans-serif';
    const titleLayout = fitTextLayout(
      ctx,
      slide.headline,
      width - margin * 2,
      height * 0.34,
      titleSize,
      800,
      titleFontFamily,
      42
    );

    const afterHeadlineY = drawTextWithHighlighter(
      ctx,
      slide.headline,
      slide.keywords,
      margin,
      Math.round(height * 0.2),
      width - margin * 2,
      titleLayout.fontSize,
      `800 ${titleLayout.fontSize}px ${titleFontFamily}`,
      project.brand.accentColor,
      timeInSeconds,
      slide.duration * 0.35,
      titleLayout.lineHeight,
      true
    );

    if (slide.bodyText) {
      const bodyFontFamily = 'Inter, sans-serif';
      const bodyLayout = fitTextLayout(
        ctx,
        slide.bodyText,
        width - (margin + 24) * 2,
        height * 0.23,
        36,
        600,
        bodyFontFamily,
        24
      );
      drawTextWithHighlighter(
        ctx,
        slide.bodyText,
        slide.keywords,
        margin + 24,
        afterHeadlineY + 24,
        width - (margin + 24) * 2,
        bodyLayout.fontSize,
        `600 ${bodyLayout.fontSize}px ${bodyFontFamily}`,
        project.brand.accentColor,
        timeInSeconds,
        slide.duration * 0.65,
        bodyLayout.lineHeight,
        true
      );
    }

    drawQuestionBubbles(ctx, project, width, height, timeInSeconds);
    drawFloatingMascot(ctx, project, width, height, slide, timeInSeconds);
    return;
  }

  if (slide.role === 'cta') {
    // SLIDE TERAKHIR (CTA): Kartu berselotip + tombol Simpan & Bagikan + pil + Ikuti @handle
    const cardX = margin;
    const cardY = Math.round(height * 0.17);
    const cardW = width - margin * 2;
    const cardH = Math.round(height * 0.32);

    drawTapedCard(ctx, cardX, cardY, cardW, cardH, -0.012, project.brand.primaryColor, timeInSeconds * 1.8);

    const headlineFontFamily = '"Plus Jakarta Sans", Inter, sans-serif';
    const headlineLayout = fitTextLayout(
      ctx,
      slide.headline,
      cardW - 88,
      cardH * 0.47,
      54,
      800,
      headlineFontFamily,
      30
    );
    const afterHeadlineY = drawTextWithHighlighter(
      ctx,
      slide.headline,
      slide.keywords,
      cardX + 44,
      cardY + 46,
      cardW - 88,
      headlineLayout.fontSize,
      `800 ${headlineLayout.fontSize}px ${headlineFontFamily}`,
      project.brand.accentColor,
      timeInSeconds,
      slide.duration * 0.35,
      headlineLayout.lineHeight,
      true
    );

    if (slide.bodyText) {
      const bodyFontFamily = 'Inter, sans-serif';
      const bodyY = afterHeadlineY + 18;
      const bodyLayout = fitTextLayout(
        ctx,
        slide.bodyText,
        cardW - 96,
        Math.max(80, cardY + cardH - bodyY - 22),
        32,
        500,
        bodyFontFamily,
        22
      );
      drawTextWithHighlighter(
        ctx,
        slide.bodyText,
        slide.keywords,
        cardX + 48,
        bodyY,
        cardW - 96,
        bodyLayout.fontSize,
        `500 ${bodyLayout.fontSize}px ${bodyFontFamily}`,
        project.brand.accentColor,
        timeInSeconds,
        slide.duration * 0.65,
        bodyLayout.lineHeight,
        true
      );
    }

    // Dua kartu aksi kecil: Simpan & Bagikan
    const actionY = cardY + cardH + 34;
    const actions = [
      { label: 'Simpan', icon: '★', x: width * 0.36, delay: 1.5 },
      { label: 'Bagikan', icon: '↗', x: width * 0.64, delay: 1.8 },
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

      ctx.fillStyle = '#0f172a';
      ctx.font = '700 24px Inter, sans-serif';
      ctx.fillText(act.label, 0, 26);
      ctx.restore();
    }

    drawFloatingMascot(ctx, project, width, height, slide, timeInSeconds);

    // Pil tombol "+ Ikuti @handle" di bawah karakter
    const pillP = easeOutBack((timeInSeconds - 2.1) * 2.2);
    if (pillP > 0.01) {
      ctx.save();
      ctx.translate(width / 2, height - 135);
      ctx.scale(pillP, pillP);
      const pillLabel = `+ Ikuti ${project.brand.handle || '@akunmu'}`;
      ctx.font = '700 26px Inter, sans-serif';
      const pw = Math.max(280, ctx.measureText(pillLabel).width + 64);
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

      ctx.fillStyle = project.brand.primaryColor;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(pillLabel, 0, 1);
      ctx.restore();
    }
    return;
  }

  // SLIDE TENGAH (POINT): Kartu berselotip + nomor lingkaran + stabilo + maskot melayang di bawah
  const rawSegments = slide.bodyText
    .split(/(?<=[.;])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const bodySegments = rawSegments.length > 2
    ? [
        rawSegments.slice(0, Math.ceil(rawSegments.length / 2)).join(' '),
        rawSegments.slice(Math.ceil(rawSegments.length / 2)).join(' '),
      ]
    : rawSegments;
  const items = [slide.headline, ...bodySegments].slice(0, 3);

  const startY = Math.round(height * 0.16);
  const cardGap = 28;
  const availableH = Math.round(height * 0.56);
  const cardH = Math.min(230, Math.floor((availableH - cardGap * (items.length - 1)) / items.length));

  items.forEach((itemText, idx) => {
    const cardDelay = idx * 0.25;
    const cardProgress = Math.max(0, (timeInSeconds - cardDelay) * 2.0);
    if (cardProgress <= 0.01) return;

    const cy = startY + idx * (cardH + cardGap);
    const tilt = idx % 2 === 0 ? -0.014 : 0.014;
    drawTapedCard(ctx, margin, cy, width - margin * 2, cardH, tilt, project.brand.primaryColor, cardProgress);

    // Lingkaran nomor langkah (1, 2, 3) di kiri kartu
    ctx.save();
    ctx.globalAlpha = Math.min(1, cardProgress * 1.5);
    const badgeX = margin + 56;
    const badgeY = cy + cardH / 2;
    ctx.fillStyle = idx === 1 ? project.brand.accentColor : `${project.brand.primaryColor}20`;
    ctx.beginPath();
    ctx.arc(badgeX, badgeY, 30, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = idx === 1 ? '#0f172a' : project.brand.primaryColor;
    ctx.font = '800 30px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${idx + 1}`, badgeX, badgeY + 1);
    ctx.restore();

    // Teks poin kata demi kata + stabilo kuning
    const textX = margin + 108;
    const textW = width - margin * 2 - 148;
    const textFontSize = items.length === 1 ? 46 : 36;
    const textLayout = fitTextLayout(
      ctx,
      itemText,
      textW,
      cardH - 44,
      textFontSize,
      700,
      '"Plus Jakarta Sans", Inter, sans-serif',
      22
    );
    drawTextWithHighlighter(
      ctx,
      itemText,
      slide.keywords,
      textX,
      cy + Math.max(28, (cardH - textFontSize * 2.2) / 2),
      textW,
      textLayout.fontSize,
      `700 ${textLayout.fontSize}px "Plus Jakarta Sans", Inter, sans-serif`,
      project.brand.accentColor,
      Math.max(0, timeInSeconds - cardDelay),
      idx === 0
        ? slide.duration * 0.35
        : Math.max(0.5, slide.duration * 0.65 - cardDelay),
      textLayout.lineHeight,
      false
    );
  });

  drawFloatingMascot(ctx, project, width, height, slide, timeInSeconds);
}

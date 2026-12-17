import { describe, expect, it, vi } from 'vitest';
import type { CarouselProject } from '../schema/carousel';
import { CAROUSEL_SIZES, renderSlideAtTime } from './renderer';

function createRecordingContext() {
  const numericText: string[] = [];
  const renderedText: string[] = [];
  const translations: number[][] = [];
  const mascotPositions: number[][] = [];
  const textDraws: {
    text: string;
    x: number;
    y: number;
    align: CanvasTextAlign;
    fontSize: number;
    fillStyle: string;
  }[] = [];
  let textAlign: CanvasTextAlign = 'start';
  let fontSize = 0;
  let fillStyle = '';
  const ellipse = vi.fn();
  const translate = vi.fn((x: number, y: number) => translations.push([x, y]));
  ellipse.mockImplementation(() => {
    const position = translations.at(-1);
    if (position) mascotPositions.push(position);
  });
  const context = new Proxy(
    {
      fillText: vi.fn((text: string, x: number, y: number) => {
        renderedText.push(text);
        textDraws.push({ text, x, y, align: textAlign, fontSize, fillStyle });
        if (/^\d+$/.test(text)) numericText.push(text);
      }),
      measureText: vi.fn((text: string) => ({ width: text.length * 10 })),
      createRadialGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
      ellipse,
      translate,
    } as unknown as CanvasRenderingContext2D,
    {
      get(target, key, receiver) {
        return Reflect.get(target, key, receiver) ?? vi.fn();
      },
      set(target, key, value, receiver) {
        if (key === 'textAlign') textAlign = value as CanvasTextAlign;
        if (key === 'font') {
          const fontSizeMatch = /(\d+(?:\.\d+)?)px/.exec(String(value));
          if (fontSizeMatch) fontSize = Number(fontSizeMatch[1]);
        }
        if (key === 'fillStyle' && typeof value === 'string') fillStyle = value;
        return Reflect.set(target, key, value, receiver);
      },
    }
  );

  return { context, numericText, renderedText, ellipse, mascotPositions, translations, textDraws };
}

function createProject(
  characterType: CarouselProject['character']['type'] = 'robot',
  roles: CarouselProject['slides'][number]['role'][] = ['hook', 'point', 'point', 'point', 'cta'],
  aspectRatio: CarouselProject['aspectRatio'] = '9:16'
): CarouselProject {
  const slideData = [
    ['Hook headline', 'Hook body.'],
    ['First point', 'First body sentence.'],
    ['Second point', 'Second body one. Second body two. Third body three. Fourth body four.'],
    ['Third point', 'Third body sentence.'],
    ['CTA headline', 'CTA body.'],
  ];

  return {
    aspectRatio,
    fps: 30,
    brand: {
      handle: '@motionforge',
      primaryColor: '#2563eb',
      accentColor: '#facc15',
      bgColor: '#f8fafc',
      fontStyle: 'modern_bold',
    },
    character: {
      type: characterType,
      offsetX: 0,
      offsetY: 0,
      ...(characterType === 'custom' ? { customImageUrl: 'unloaded-image' } : {}),
    },
    audio: { enabled: false, includeSilentVersion: false, mood: 'ceria' },
    slides: slideData.map(([headline, bodyText], index) => ({
      slideNumber: index + 1,
      totalSlides: slideData.length,
      role: roles[index],
      duration: 6,
      headline,
      keywords: [],
      bodyText,
      badgeText: `SLIDE ${index + 1}`,
      supportType: 'chip',
      layoutVariant: 'classic',
    })),
  };
}

function expectCenteredTextRows(
  textDraws: ReturnType<typeof createRecordingContext>['textDraws'],
  words: string[],
  centerX: number
) {
  const lines = new Map<number, typeof textDraws>();
  for (const draw of textDraws.filter(({ text }) => words.includes(text))) {
    const line = lines.get(draw.y) ?? [];
    line.push(draw);
    lines.set(draw.y, line);
  }

  const rows = [...lines.entries()]
    .map(([y, draws]) => ({ y, draws }))
    .sort((a, b) => a.y - b.y);
  expect(rows.length).toBeGreaterThan(0);

  for (const row of rows) {
    expect(row.draws.every(({ align }) => align === 'center')).toBe(true);
    const left = Math.min(...row.draws.map(({ text, x }) => x - (text.length * 10) / 2));
    const right = Math.max(...row.draws.map(({ text, x }) => x + (text.length * 10) / 2));
    expect((left + right) / 2).toBeCloseTo(centerX, 2);
  }
  return rows;
}

describe('renderSlideAtTime', () => {
  it('continues point card numbering using the number of cards on preceding point slides', () => {
    const project = createProject();
    const expectedNumbers = [
      { slideIndex: 1, numbers: ['1', '2'] },
      { slideIndex: 2, numbers: ['3', '4', '5', '6'] },
      { slideIndex: 3, numbers: ['7', '8'] },
    ];

    for (const { slideIndex, numbers } of expectedNumbers) {
      const { context, numericText } = createRecordingContext();
      renderSlideAtTime(context, project, slideIndex, 5);
      expect(numericText).toEqual(numbers);
    }
  });

  it.each(['robot', 'custom'] as const)(
    'renders the %s mascot only on hook/CTA slides',
    (characterType) => {
      const project = createProject(characterType, ['hook', 'hook', 'cta', 'point', 'cta']);

      for (const slideIndex of [1, 2, 3]) {
        const { context, ellipse } = createRecordingContext();
        renderSlideAtTime(context, project, slideIndex, 5);
        expect(ellipse).not.toHaveBeenCalled();
      }

      for (const slideIndex of [0, 4]) {
        const { context, ellipse } = createRecordingContext();
        renderSlideAtTime(context, project, slideIndex, 5);
        expect(ellipse).toHaveBeenCalledOnce();
      }
    }
  );

  it('does not render a mascot when its type is none', () => {
    const project = createProject('none');
    const { context, ellipse } = createRecordingContext();

    renderSlideAtTime(context, project, 0, 5);
    expect(ellipse).not.toHaveBeenCalled();
  });

  it('also shows the mascot at first/last positions when slide roles are point', () => {
    const project = createProject('robot', ['point', 'point', 'point', 'point', 'point']);

    for (const slideIndex of [0, 4]) {
      const { context, ellipse } = createRecordingContext();
      renderSlideAtTime(context, project, slideIndex, 5);
      expect(ellipse).toHaveBeenCalledOnce();
    }

    for (const slideIndex of [1, 2, 3]) {
      const { context, ellipse } = createRecordingContext();
      renderSlideAtTime(context, project, slideIndex, 5);
      expect(ellipse).not.toHaveBeenCalled();
    }
  });

  it('applies character offsets and draws long unbroken text without dropping characters', () => {
    const project = createProject();
    project.character.offsetX = 120;
    project.character.offsetY = -80;
    project.slides[1] = {
      ...project.slides[1],
      headline: 'X'.repeat(110),
      bodyText: 'Y'.repeat(280),
    };
    const { context, mascotPositions } = createRecordingContext();

    renderSlideAtTime(context, project, 0, 3);
    expect(mascotPositions).toHaveLength(1);
    expect(mascotPositions[0][0]).toBe(1080 / 2 + 120);
    expect(mascotPositions[0][1]).toBeCloseTo(1920 * 0.72 - 80 + Math.sin(3 * 2.6) * 9);

    const { context: earlyContext, mascotPositions: earlyPosition } = createRecordingContext();
    renderSlideAtTime(earlyContext, project, 0, 0.2);
    expect(earlyPosition[0][0]).toBe(1080 / 2 + 120);

    const { context: ctaContext, mascotPositions: ctaPosition } = createRecordingContext();
    renderSlideAtTime(ctaContext, project, 4, 3);
    expect(ctaPosition[0][0]).toBe(1080 / 2 + 120);
    expect(ctaPosition[0][1]).toBeCloseTo(1920 * 0.72 - 80 + Math.sin(3 * 2.6) * 9);

    const { context: pointContext, renderedText: pointText } = createRecordingContext();
    renderSlideAtTime(pointContext, project, 1, 5);
    expect(pointText.filter((text) => /^X+$/.test(text)).join('')).toBe('X'.repeat(110));
    expect(pointText.filter((text) => /^Y+$/.test(text)).join('')).toBe('Y'.repeat(280));
  });

  it('does not render question-mark ornaments', () => {
    const project = createProject('none');
    const { context, renderedText } = createRecordingContext();
    renderSlideAtTime(context, project, 0, 5);
    expect(renderedText).not.toContain('?');
  });

  it('uses automatic contrast and per-slide text color overrides', () => {
    const project = createProject('none');
    project.brand.bgColor = '#0f172a';
    project.slides[1].textColor = undefined;

    const automatic = createRecordingContext();
    renderSlideAtTime(automatic.context, project, 1, 5);
    const automaticText = automatic.textDraws.find(({ text }) => text === 'First');
    expect(automaticText?.fillStyle).toBe('#f8fafc');

    project.brand.bgColor = '#f8fafc';
    project.slides[1].textColor = '#ff00ff';
    const manual = createRecordingContext();
    renderSlideAtTime(manual.context, project, 1, 5);
    const manualText = manual.textDraws.find(({ text }) => text === 'First');
    expect(manualText?.fillStyle).toBe('#ff00ff');
  });

  it.each(['9:16', '16:9'] as const)(
    'centers hook and CTA text blocks and mascot for %s',
    (aspectRatio) => {
      const project = createProject('robot', undefined, aspectRatio);
      const { width, height } = CAROUSEL_SIZES[aspectRatio];
      const hookRecording = createRecordingContext();

      renderSlideAtTime(hookRecording.context, project, 0, 5);
      const hookRows = expectCenteredTextRows(
        hookRecording.textDraws,
        ['Hook', 'headline', 'body.'],
        width / 2
      );
      expect(hookRows).toHaveLength(2);
      const hookTextBottom =
        hookRows[1].y + hookRows[1].draws[0].fontSize * 1.18;
      const hookSafeTop = Math.round(height * 0.14);
      const hookSafeBottom = Math.round(height * 0.72 - 170);
      expect((hookRows[0].y + hookTextBottom) / 2).toBeCloseTo(
        (hookSafeTop + hookSafeBottom) / 2,
        0
      );
      expect(hookRecording.mascotPositions[0][0]).toBe(width / 2);

      const ctaRecording = createRecordingContext();
      renderSlideAtTime(ctaRecording.context, project, 4, 5);
      const ctaRows = expectCenteredTextRows(
        ctaRecording.textDraws,
        ['CTA', 'headline', 'body.'],
        width / 2
      );
      expect(ctaRows).toHaveLength(2);
      expect(ctaRecording.translations[0][0]).toBe(width / 2);
      expect(ctaRecording.translations[0][1] + 104).toBeCloseTo(
        (Math.round(height * 0.12) + Math.round(height * 0.72 - 135)) / 2,
        0
      );
      expect(ctaRecording.mascotPositions[0][0]).toBe(width / 2);
    }
  );

  it('uses the requested output sizes and lays landscape point cards in two columns', () => {
    expect(CAROUSEL_SIZES['9:16']).toEqual({ width: 1080, height: 1920 });
    expect(CAROUSEL_SIZES['16:9']).toEqual({ width: 1920, height: 1080 });

    const project = createProject('none', undefined, '16:9');
    const { context, translations } = createRecordingContext();
    renderSlideAtTime(context, project, 2, 5);

    const cardCenters = translations.filter((_, index) => index % 3 === 0);
    expect(cardCenters).toHaveLength(4);
    expect(cardCenters[0][0]).toBeLessThan(cardCenters[1][0]);
    expect(cardCenters[0][1]).toBe(cardCenters[1][1]);
    expect(cardCenters[2][1]).toBeGreaterThan(cardCenters[0][1]);
  });

  it('centers the unpaired final landscape point card', () => {
    const project = createProject('none', undefined, '16:9');
    project.slides[1] = {
      ...project.slides[1],
      bodyText: 'First body sentence. Second body sentence.',
    };
    const { context, translations } = createRecordingContext();

    renderSlideAtTime(context, project, 1, 5);

    const cardCenters = translations.filter((_, index) => index % 3 === 0);
    expect(cardCenters).toHaveLength(3);
    expect(cardCenters[0][0]).toBeLessThan(1920 / 2);
    expect(cardCenters[1][0]).toBeGreaterThan(1920 / 2);
    expect(cardCenters[2][0]).toBe(1920 / 2);
    expect(cardCenters[2][1]).toBeGreaterThan(cardCenters[0][1]);
  });
});

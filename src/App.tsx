import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Download,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import {
  CarouselProjectSchema,
  type CarouselProject,
} from './schema/carousel';
import { CAROUSEL_SIZES, preloadCarouselImages, renderSlideAtTime } from './engine/renderer';
import { exportCarouselZip } from './engine/exporter';
import { synthesizeCarouselAudio } from './engine/audioSynth';
import { splitScriptLocally } from './engine/localSplitter';
import { ICON_NAMES } from './engine/icons';

const initialProject: CarouselProject = {
  aspectRatio: '9:16',
  fps: 30,
  brand: {
    handle: '@akunmu',
    primaryColor: '#0d9488',
    accentColor: '#facc15',
    bgColor: '#f8fafc',
    fontStyle: 'modern_bold',
  },
  character: { type: 'robot', offsetX: 0, offsetY: 0 },
  audio: { enabled: true, includeSilentVersion: true, mood: 'ceria' },
  slides: [
    {
      slideNumber: 1,
      totalSlides: 3,
      role: 'hook',
      duration: 6.5,
      headline: 'Tidak semua yang dibagikan itu benar?',
      keywords: ['benar'],
      bodyText: 'Banyak orang langsung percaya tanpa memeriksa sumber aslinya.',
      badgeText: 'MULAI DARI SINI',
      supportType: 'chip',
      layoutVariant: 'classic',
    },
    {
      slideNumber: 2,
      totalSlides: 3,
      role: 'point',
      duration: 7.5,
      headline: 'Cek sumber aslinya sebelum percaya',
      keywords: ['sumber', 'percaya'],
      bodyText: 'Bandingkan dari dua media terpercaya. Tahan jari sebelum menekan tombol bagikan.',
      badgeText: 'POIN UTAMA',
      supportType: 'highlight_box',
      layoutVariant: 'classic',
    },
    {
      slideNumber: 3,
      totalSlides: 3,
      role: 'cta',
      duration: 7,
      headline: 'Satu pertanyaan bisa menyelamatkan banyak orang',
      keywords: ['Satu pertanyaan'],
      bodyText: 'Simpan postingan ini dan tulis di komentar berita apa yang pernah membuatmu ragu!',
      badgeText: 'AKSI SEKARANG',
      supportType: 'progress_ring',
      layoutVariant: 'classic',
    },
  ],
};

const DRAFT_STORAGE_KEY = 'motionforge-carousel-draft-v1';
const SERVER_REQUEST_TIMEOUT_MS = 200_000;
const MAX_IMAGE_SIZE = 512;
const ALLOWED_IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);

interface CarouselDraft {
  project: CarouselProject;
  script: string;
  slideCount: number;
}

interface TextColorControlsProps {
  value?: string;
  allowInherit?: boolean;
  onChange: (value?: string) => void;
}

function TextColorControls({
  value,
  allowInherit = false,
  onChange,
}: TextColorControlsProps) {
  const customColor =
    value && /^#[0-9a-f]{6}$/i.test(value) ? value : '#0f172a';

  return (
    <div className="text-color-controls">
      {allowInherit && (
        <button
          type="button"
          className={!value ? 'active' : ''}
          aria-pressed={!value}
          onClick={() => onChange(undefined)}
        >
          Ikuti Tema
        </button>
      )}
      <button
        type="button"
        className={value === 'auto' || (!allowInherit && !value) ? 'active' : ''}
        aria-pressed={value === 'auto' || (!allowInherit && !value)}
        onClick={() => onChange(allowInherit ? 'auto' : undefined)}
      >
        Otomatis
      </button>
      <button
        type="button"
        className={value === '#0f172a' ? 'active' : ''}
        aria-pressed={value === '#0f172a'}
        onClick={() => onChange('#0f172a')}
      >
        Gelap
      </button>
      <button
        type="button"
        className={value === '#f8fafc' ? 'active' : ''}
        aria-pressed={value === '#f8fafc'}
        onClick={() => onChange('#f8fafc')}
      >
        Terang
      </button>
      <label className="custom-text-color" aria-label="Warna teks bebas">
        <input
          type="color"
          value={customColor}
          onChange={(event) => onChange(event.target.value)}
        />
      </label>
    </div>
  );
}

function loadDraft(): CarouselDraft | null {
  if (typeof localStorage === 'undefined') return null;

  try {
    const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CarouselDraft>;
    const savedProject = parsed.project;
    const savedCharacterType = savedProject ? String(savedProject.character.type) : '';
    const characterType =
      savedCharacterType === 'floating_robot'
        ? 'robot'
        : savedCharacterType === 'custom_image'
          ? 'custom'
          : savedCharacterType;
    const projectInput = savedProject
      ? {
          ...savedProject,
          aspectRatio: ['9:16', '16:9'].includes(String(savedProject.aspectRatio))
            ? savedProject.aspectRatio
            : '9:16',
          character: { ...savedProject.character, type: characterType },
        }
      : savedProject;
    const projectResult = CarouselProjectSchema.safeParse(projectInput);
    if (!projectResult.success) return null;

    return {
      project: projectResult.data,
      script: typeof parsed.script === 'string' ? parsed.script : '',
      slideCount:
        typeof parsed.slideCount === 'number'
          ? Math.max(3, Math.min(12, Math.round(parsed.slideCount)))
          : 5,
    };
  } catch {
    return null;
  }
}

function resizeAndEncodeImage(file: File, removeWhiteBackground: boolean): Promise<string> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      const scale = Math.min(1, MAX_IMAGE_SIZE / Math.max(img.naturalWidth, img.naturalHeight));
      const width = Math.max(1, Math.round(img.naturalWidth * scale));
      const height = Math.max(1, Math.round(img.naturalHeight * scale));
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');

      if (!ctx) {
        URL.revokeObjectURL(objectUrl);
        reject(new Error('Canvas tidak tersedia untuk memproses gambar.'));
        return;
      }

      ctx.drawImage(img, 0, 0, width, height);
      if (removeWhiteBackground) {
        const imageData = ctx.getImageData(0, 0, width, height);
        const pixels = imageData.data;
        const bgR = pixels[0];
        const bgG = pixels[1];
        const bgB = pixels[2];
        const isLightBackground = bgR > 235 && bgG > 235 && bgB > 235;

        if (isLightBackground) {
          for (let index = 0; index < pixels.length; index += 4) {
            if (pixels[index] > 238 && pixels[index + 1] > 238 && pixels[index + 2] > 238) {
              pixels[index + 3] = 0;
            }
          }
          ctx.putImageData(imageData, 0, 0);
        }
      }

      URL.revokeObjectURL(objectUrl);
      resolve(canvas.toDataURL('image/webp', 0.84));
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Gambar tidak dapat dibaca.'));
    };
    img.src = objectUrl;
  });
}

function normalizeSlides(slides: CarouselProject['slides']): CarouselProject['slides'] {
  const totalSlides = slides.length;
  return slides.map((slide, index) => ({
    ...slide,
    slideNumber: index + 1,
    totalSlides,
    role: index === 0 ? 'hook' : index === totalSlides - 1 ? 'cta' : 'point',
  }));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export function App() {
  const savedDraftRef = useRef(loadDraft());
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const audioSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const audioSessionRef = useRef(0);
  const timeRef = useRef(0);
  const exportAbortRef = useRef<AbortController | null>(null);
  const storageWarningShownRef = useRef(false);

  const [project, setProject] = useState<CarouselProject>(
    savedDraftRef.current?.project ?? initialProject
  );
  const [script, setScript] = useState(
    savedDraftRef.current?.script ??
      'buatkan isinya tentang: cara membuat konten edukasi yang mudah dipahami'
  );
  const [slideCount, setSlideCount] = useState(savedDraftRef.current?.slideCount ?? 5);
  const [activeSlide, setActiveSlide] = useState(0);
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);
  const [serverAvailable, setServerAvailable] = useState(false);
  timeRef.current = time;
  const activeSlideDuration = project.slides[activeSlide]?.duration ?? 6;
  const audioEnabled = project.audio.enabled;
  const audioMood = project.audio.mood;
  const logoDataUrl = project.brand.logoDataUrl;
  const characterType = project.character.type;
  const customImageUrl = project.character.customImageUrl;

  const killAudioImmediately = useCallback(() => {
    audioSessionRef.current += 1;
    if (audioSourceRef.current) {
      try {
        audioSourceRef.current.stop(0);
        audioSourceRef.current.disconnect();
      } catch {
        // Sudah berhenti
      }
      audioSourceRef.current = null;
    }
    if (audioCtxRef.current && audioCtxRef.current.state === 'running') {
      void audioCtxRef.current.suspend();
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(
        DRAFT_STORAGE_KEY,
        JSON.stringify({ project, script, slideCount } satisfies CarouselDraft)
      );
    } catch (error) {
      const isQuotaError =
        error instanceof DOMException && error.name === 'QuotaExceededError';
      if (!storageWarningShownRef.current) {
        setNotice(
          isQuotaError
            ? 'Penyimpanan draft penuh. Hapus logo/maskot besar atau gunakan browser dengan penyimpanan lebih luas.'
            : 'Draft tidak dapat disimpan otomatis. Periksa izin penyimpanan browser.'
        );
        storageWarningShownRef.current = true;
      }
    }
  }, [project, script, slideCount]);

  useEffect(() => {
    let active = true;
    const checkServer = async () => {
      try {
        const response = await fetch('/api/health', { cache: 'no-store' });
        if (active) setServerAvailable(response.ok);
      } catch {
        if (active) setServerAvailable(false);
      }
    };
    const handleOnline = () => {
      void checkServer();
    };
    const handleOffline = () => setServerAvailable(false);
    void checkServer();
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      active = false;
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    void preloadCarouselImages({
      brand: { logoDataUrl },
      character: { type: characterType, customImageUrl },
    });
  }, [logoDataUrl, customImageUrl, characterType]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const size = CAROUSEL_SIZES[project.aspectRatio];
    canvas.width = size.width;
    canvas.height = size.height;
    const ctx = canvas.getContext('2d');
    if (ctx) renderSlideAtTime(ctx, project, activeSlide, time);
  }, [project, activeSlide, time]);

  useEffect(() => {
    killAudioImmediately();
    if (!playing || !audioEnabled) return;

    const currentSession = audioSessionRef.current;

    const startPreviewAudio = async () => {
      try {
        const buffer = await synthesizeCarouselAudio(activeSlideDuration, audioMood, 1);
        if (currentSession !== audioSessionRef.current || !buffer) return;

        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!audioCtxRef.current) {
          audioCtxRef.current = new AudioCtx();
        }
        if (audioCtxRef.current.state === 'suspended') {
          await audioCtxRef.current.resume();
        }
        if (currentSession !== audioSessionRef.current) {
          void audioCtxRef.current.suspend();
          return;
        }

        const source = audioCtxRef.current.createBufferSource();
        source.buffer = buffer;
        source.loop = true;
        source.connect(audioCtxRef.current.destination);
        source.start(0, timeRef.current % activeSlideDuration);
        audioSourceRef.current = source;
      } catch {
        // Menunggu interaksi klik pertama user
      }
    };

    void startPreviewAudio();
    return () => {
      killAudioImmediately();
    };
  }, [playing, audioEnabled, audioMood, activeSlideDuration, killAudioImmediately]);

  useEffect(() => {
    if (!playing) return;
    let last = performance.now();
    const tick = (now: number) => {
      const delta = (now - last) / 1000;
      last = now;
      setTime((previous) => {
        const next = previous + delta;
        return next >= activeSlideDuration ? 0 : next;
      });
      animationRef.current = requestAnimationFrame(tick);
    };
    animationRef.current = requestAnimationFrame(tick);
    return () => {
      if (animationRef.current) cancelAnimationFrame(animationRef.current);
    };
  }, [playing, activeSlide, activeSlideDuration]);

  const updateBrand = <K extends keyof CarouselProject['brand']>(key: K, value: CarouselProject['brand'][K]) => {
    setProject((current) => ({ ...current, brand: { ...current.brand, [key]: value } }));
  };

  const updateCharacter = <K extends keyof CarouselProject['character']>(key: K, value: CarouselProject['character'][K]) => {
    setProject((current) => ({ ...current, character: { ...current.character, [key]: value } }));
  };

  const resetCharacterPosition = () => {
    setProject((current) => ({
      ...current,
      character: { ...current.character, offsetX: 0, offsetY: 0 },
    }));
  };

  const removeCustomCharacter = () => {
    setProject((current) => ({
      ...current,
      character: {
        ...current.character,
        type: 'none',
        customImageUrl: undefined,
        offsetX: 0,
        offsetY: 0,
      },
    }));
  };

  const updateAudio = <K extends keyof CarouselProject['audio']>(key: K, value: CarouselProject['audio'][K]) => {
    if (key === 'enabled' && value === false) {
      killAudioImmediately();
    }
    setProject((current) => ({ ...current, audio: { ...current.audio, [key]: value } }));
  };

  const updateActiveSlide = <K extends keyof CarouselProject['slides'][number]>(
    key: K,
    value: CarouselProject['slides'][number][K]
  ) => {
    setProject((current) => ({
      ...current,
      slides: current.slides.map((slide, index) =>
        index === activeSlide ? { ...slide, [key]: value } : slide
      ),
    }));
  };

  const readImage = async (file: File | undefined, target: 'brand' | 'character') => {
    if (!file) return;
    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      setNotice('File harus berupa gambar PNG, JPEG, atau WebP.');
      return;
    }

    try {
      const dataUrl = await resizeAndEncodeImage(file, target === 'character');
      if (target === 'brand') {
        updateBrand('logoDataUrl', dataUrl);
        setNotice('Logo brand berhasil dikompres dan dipasang di header.');
      } else {
        setProject((current) => ({
          ...current,
          character: { ...current.character, type: 'custom', customImageUrl: dataUrl },
        }));
        setNotice('Maskot kustom berhasil dikompres dan diaktifkan.');
      }
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Gagal memproses gambar.');
    }
  };

  const resetDraft = () => {
    if (!window.confirm('Reset seluruh draft ke kondisi awal? Perubahan yang belum diekspor akan hilang.')) {
      return;
    }

    killAudioImmediately();
    setProject(structuredClone(initialProject));
    setScript('buatkan isinya tentang: cara membuat konten edukasi yang mudah dipahami');
    setSlideCount(5);
    setActiveSlide(0);
    setTime(0);
    setNotice('Draft berhasil dikembalikan ke kondisi awal.');
  };

  const addSlide = () => {
    setProject((current) => {
      if (current.slides.length >= 12) return current;
      const newSlide: CarouselProject['slides'][number] = {
        slideNumber: current.slides.length + 1,
        totalSlides: current.slides.length + 1,
        role: 'cta',
        duration: 6,
        headline: 'Judul slide baru',
        keywords: [],
        bodyText: 'Tambahkan deskripsi singkat untuk slide ini.',
        badgeText: 'POIN BARU',
        supportType: 'chip',
        layoutVariant: 'classic',
      };
      return { ...current, slides: normalizeSlides([...current.slides, newSlide]) };
    });
    setActiveSlide(project.slides.length);
  };

  const removeActiveSlide = () => {
    if (project.slides.length <= 3) {
      setNotice('Carousel minimal harus memiliki 3 slide.');
      return;
    }

    setProject((current) => ({
      ...current,
      slides: normalizeSlides(current.slides.filter((_, index) => index !== activeSlide)),
    }));
    setActiveSlide((current) => Math.max(0, Math.min(current, project.slides.length - 2)));
    setTime(0);
  };

  const generateCarousel = async () => {
    setGenerating(true);
    setNotice(null);

    const lower = script.toLowerCase();
    const detectedMood = lower.includes('tenang')
      ? 'tenang'
      : lower.includes('semangat')
        ? 'semangat'
        : lower.includes('serius')
          ? 'serius'
          : project.audio.mood;
    const detectedAudioEnabled = lower.includes('tanpa suara') ? false : project.audio.enabled;
    const detectedCharType = lower.includes('tanpa karakter')
      ? 'none'
      : lower.includes('robot') && !project.character.customImageUrl
        ? 'robot'
        : project.character.type;

    if (!detectedAudioEnabled) killAudioImmediately();

    const requestPayload = {
      script,
      slideCount,
      aspectRatio: project.aspectRatio,
      brand: project.brand,
      character: { ...project.character, type: detectedCharType },
      audio: { ...project.audio, enabled: detectedAudioEnabled, mood: detectedMood },
    };

    const applyLocalFallback = (reason?: string) => {
      const generated = splitScriptLocally(script, {
        slideCount,
        aspectRatio: project.aspectRatio,
        brand: project.brand,
        character: { ...project.character, type: detectedCharType },
        audio: { ...project.audio, enabled: detectedAudioEnabled, mood: detectedMood },
      });
      setProject(generated);
      setActiveSlide(0);
      setTime(0);
      setServerAvailable(false);
      setNotice([
        reason,
        `Mode Offline Aktif — Carousel ${generated.slides.length} slide dibuat langsung di browser tanpa server.`,
      ].filter(Boolean).join(' '));
    };

    try {
      if (!navigator.onLine) {
        applyLocalFallback('Perangkat sedang offline; request API tidak dapat dikirim.');
        return;
      }

      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), SERVER_REQUEST_TIMEOUT_MS);
      let response: Response;
      let responseBody: string;

      try {
        response = await fetch('/api/generate-carousel', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(requestPayload),
          signal: controller.signal,
        });
        responseBody = await response.text();
      } finally {
        window.clearTimeout(timeout);
      }

      let data: unknown;
      try {
        data = JSON.parse(responseBody);
      } catch {
        applyLocalFallback(
          `API mengembalikan respons kosong atau JSON tidak valid (HTTP ${response.status}).`
        );
        return;
      }

      if (!isRecord(data)) {
        applyLocalFallback(
          `API mengembalikan data yang tidak valid (HTTP ${response.status}).`
        );
        return;
      }

      const responseData = data;
      if (!response.ok) {
        const detail =
          typeof responseData.error === 'string'
            ? responseData.error
            : 'Server tidak memberikan detail error.';
        applyLocalFallback(
          `API gagal dengan HTTP ${response.status}: ${detail}`
        );
        return;
      }

      if (!isRecord(responseData.project)) {
        applyLocalFallback('Respons API tidak berisi proyek carousel yang valid.');
        return;
      }

      const generated = CarouselProjectSchema.parse({
        ...responseData.project,
        brand: project.brand,
        character: { ...project.character, type: detectedCharType },
        audio: { ...project.audio, enabled: detectedAudioEnabled, mood: detectedMood },
      });
      setProject(generated);
      setActiveSlide(0);
      setTime(0);
      setServerAvailable(true);
      setNotice(`Carousel ${generated.slides.length} slide berhasil dibuat.`);
    } catch (error) {
      if (
        error instanceof DOMException &&
        (error.name === 'AbortError' || error.name === 'TimeoutError')
      ) {
        applyLocalFallback(
          `Request API melewati batas ${SERVER_REQUEST_TIMEOUT_MS / 1000} detik; Ollama mungkin masih memuat model.`
        );
        return;
      }
      if (error instanceof TypeError) {
        applyLocalFallback(
          'API lokal tidak dapat dihubungi. Periksa server di localhost:3001 dan Ollama di localhost:11434.'
        );
        return;
      }
      if (error instanceof Error && error.name === 'ZodError') {
        applyLocalFallback(
          `Respons API tidak lolos validasi carousel: ${error.message}`
        );
        return;
      }
      setNotice(error instanceof Error ? error.message : 'Gagal membuat carousel.');
    } finally {
      setGenerating(false);
    }
  };

  const exportAll = async () => {
    if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') {
      setNotice(
        'Browser ini tidak mendukung WebCodecs untuk ekspor MP4. Gunakan Chrome atau Edge versi terbaru.'
      );
      return;
    }

    setExporting(true);
    setExportProgress(0);
    setNotice(null);
    const abortController = new AbortController();
    exportAbortRef.current = abortController;
    try {
      const blob = await exportCarouselZip(project, {
        signal: abortController.signal,
        onProgress: (_slideNumber, percent) => setExportProgress(percent),
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'MotionForge_Carousel.zip';
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setExportProgress(100);
      setNotice('Paket ZIP berisi seluruh video MP4 berhasil diekspor.');
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        setNotice('Ekspor dibatalkan.');
      } else {
        setNotice(error instanceof Error ? `Gagal ekspor: ${error.message}` : 'Gagal ekspor paket.');
      }
    } finally {
      if (exportAbortRef.current === abortController) {
        exportAbortRef.current = null;
        setExporting(false);
      }
    }
  };

  const cancelExport = () => {
    exportAbortRef.current?.abort();
  };

  const handleTogglePlay = () => {
    if (playing) {
      killAudioImmediately();
      setPlaying(false);
    } else {
      setPlaying(true);
    }
  };

  const handleToggleMute = () => {
    const nextEnabled = !project.audio.enabled;
    if (!nextEnabled) {
      killAudioImmediately();
    }
    updateAudio('enabled', nextEnabled);
  };

  const duration = activeSlideDuration;
  const activeSlideData = project.slides[activeSlide];
  const size = CAROUSEL_SIZES[project.aspectRatio];
  const previewStyle = project.aspectRatio === '9:16'
    ? { aspectRatio: '9 / 16' }
    : { aspectRatio: '16 / 9' };

  return (
    <div className="studio">
      <header className="topbar">
        <div className="brandmark"><span>MF</span><strong>MotionForge</strong></div>
        <span className="subtitle">AI Carousel Studio</span>
        <span className={`connection-status ${serverAvailable ? 'online' : 'offline'}`}>
          {serverAvailable ? 'Server AI Aktif' : 'Mode Offline Browser'}
        </span>
      </header>

      {notice && <div className="notice">{notice}</div>}

      <main className="workspace">
        <aside className="left-panel">
          <section>
            <h2>Konten</h2>
            <label>Naskah / Topik</label>
            <textarea value={script} onChange={(event) => setScript(event.target.value)} rows={6} />
            <label>Jumlah slide</label>
            <input type="number" min={3} max={12} value={slideCount} onChange={(event) => setSlideCount(Math.max(3, Math.min(12, Number(event.target.value))))} />
          </section>

          <section>
            <h2>Brand</h2>
            <label>Logo</label>
            <label className="upload"><Upload size={16} /> Upload PNG/JPG<input type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => void readImage(event.target.files?.[0], 'brand')} /></label>
            <label>Handle</label>
            <input value={project.brand.handle} onChange={(event) => updateBrand('handle', event.target.value)} />
            <div className="field-grid colors">
              <label>Utama <input type="color" value={project.brand.primaryColor} onChange={(event) => updateBrand('primaryColor', event.target.value)} /></label>
              <label>Stabilo <input type="color" value={project.brand.accentColor} onChange={(event) => updateBrand('accentColor', event.target.value)} /></label>
              <label>Latar <input type="color" value={project.brand.bgColor} onChange={(event) => updateBrand('bgColor', event.target.value)} /></label>
            </div>
            <label>Warna Teks Global</label>
            <TextColorControls
              value={project.brand.textColor}
              onChange={(textColor) => updateBrand('textColor', textColor)}
            />
            <label>Gaya font</label>
            <select value={project.brand.fontStyle} onChange={(event) => updateBrand('fontStyle', event.target.value as CarouselProject['brand']['fontStyle'])}>
              <option value="modern_bold">Modern Bold</option>
              <option value="editorial">Editorial</option>
              <option value="playful">Playful</option>
            </select>
          </section>

          <section>
            <h2>Karakter & Suara</h2>
            <label>Karakter</label>
            <select value={project.character.type} onChange={(event) => updateCharacter('type', event.target.value as CarouselProject['character']['type'])}>
              <option value="none">Tanpa Maskot</option>
              <option value="robot">Robot</option>
              <option value="custom">Custom</option>
            </select>
            <label className="upload" style={{ marginTop: '8px' }}>
              <Upload size={16} /> {project.character.customImageUrl ? 'Ganti gambar maskot' : 'Upload gambar maskot'}
              <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => void readImage(event.target.files?.[0], 'character')} />
            </label>
            {project.character.type === 'custom' && (
              <button
                type="button"
                className="remove-character"
                onClick={removeCustomCharacter}
              >
                <Trash2 size={14} /> Hapus maskot custom
              </button>
            )}
            <div className="character-position">
              <div className="character-position-heading">
                <strong>Geser Posisi Maskot (X / Y)</strong>
                <button type="button" onClick={resetCharacterPosition}>Reset Posisi</button>
              </div>
              <label>
                <span>X</span>
                <input
                  type="range"
                  min={-300}
                  max={300}
                  value={project.character.offsetX}
                  disabled={project.character.type === 'none'}
                  onChange={(event) => updateCharacter('offsetX', Number(event.target.value))}
                  aria-label="Geser posisi maskot horizontal"
                />
                <output>{project.character.offsetX}px</output>
              </label>
              <label>
                <span>Y</span>
                <input
                  type="range"
                  min={-300}
                  max={300}
                  value={project.character.offsetY}
                  disabled={project.character.type === 'none'}
                  onChange={(event) => updateCharacter('offsetY', Number(event.target.value))}
                  aria-label="Geser posisi maskot vertikal"
                />
                <output>{project.character.offsetY}px</output>
              </label>
            </div>
            <label>Mood musik</label>
            <select value={project.audio.mood} onChange={(event) => updateAudio('mood', event.target.value as CarouselProject['audio']['mood'])}>
              <option value="ceria">Ceria</option>
              <option value="tenang">Tenang</option>
              <option value="semangat">Semangat</option>
              <option value="serius">Serius</option>
            </select>
            <label className="check"><input type="checkbox" checked={project.audio.enabled} onChange={(event) => updateAudio('enabled', event.target.checked)} /> Aktifkan audio</label>
            <label className="check"><input type="checkbox" checked={project.audio.includeSilentVersion} onChange={(event) => updateAudio('includeSilentVersion', event.target.checked)} /> Sertakan versi tanpa suara</label>
          </section>

          <div className="studio-actions">
            <button className="primary" disabled={generating} onClick={() => void generateCarousel()}>
              <Sparkles size={18} /> {generating ? 'Menyusun storyboard...' : 'Generate Carousel'}
            </button>
            <button type="button" className="secondary" onClick={resetDraft}>
              <RotateCcw size={16} /> Reset Draft
            </button>
          </div>
        </aside>

        <section className="preview-panel">
          <div className="canvas-toolbar">
            <label htmlFor="canvas-ratio">Rasio</label>
            <select
              id="canvas-ratio"
              value={project.aspectRatio}
              onChange={(event) =>
                setProject((current) => ({
                  ...current,
                  aspectRatio: event.target.value as CarouselProject['aspectRatio'],
                }))
              }
            >
              <option value="9:16">9:16 · 1080×1920 · Reels/TikTok</option>
              <option value="16:9">16:9 · 1920×1080 · YouTube/Iklan</option>
            </select>
            <span>{size.width}×{size.height}</span>
          </div>
          <div className={`canvas-shell ${project.aspectRatio === '16:9' ? 'landscape' : 'portrait'}`} style={previewStyle}>
            <canvas ref={canvasRef} aria-label={`Preview slide ${activeSlide + 1}`} />
          </div>
          <div className="player">
            <button className="icon-button" aria-label={playing ? 'Pause' : 'Play'} onClick={() => void handleTogglePlay()}>
              {playing ? <Pause size={18} /> : <Play size={18} />}
            </button>
            <button
              className="icon-button"
              aria-label={project.audio.enabled ? 'Matikan Suara' : 'Nyalakan Suara'}
              onClick={handleToggleMute}
              title={project.audio.enabled ? 'Audio Aktif' : 'Audio Mati'}
            >
              {project.audio.enabled ? <Volume2 size={18} /> : <VolumeX size={18} />}
            </button>
            <input
              type="range"
              min={0}
              max={duration}
              step={0.01}
              value={time}
              onChange={(event) => setTime(Number(event.target.value))}
              aria-label="Timeline slide"
            />
            <span>{time.toFixed(1)} / {duration.toFixed(1)} dtk</span>
          </div>
          <div className="slide-tabs">
            {project.slides.map((slide, index) => (
              <button className={index === activeSlide ? 'active' : ''} key={slide.slideNumber} onClick={() => { setActiveSlide(index); setTime(0); }}>
                Slide {index + 1}
              </button>
            ))}
          </div>
          <div className="slide-actions">
            <button type="button" onClick={addSlide} disabled={project.slides.length >= 12}>
              <Plus size={16} /> Tambah Slide
            </button>
            <button type="button" onClick={removeActiveSlide} disabled={project.slides.length <= 3}>
              <Trash2 size={16} /> Hapus Slide Aktif
            </button>
            <span>{project.slides.length}/12 slide</span>
          </div>
          {activeSlideData && (
            <section className="quick-editor" aria-labelledby="quick-editor-title">
              <div className="quick-editor-heading">
                <div>
                  <h2 id="quick-editor-title">Edit Cepat Slide {activeSlide + 1}</h2>
                  <p>Perubahan langsung terlihat pada preview.</p>
                </div>
                <span>{activeSlideData.role.toUpperCase()}</span>
              </div>
              <label>
                Headline
                <input
                  type="text"
                  value={activeSlideData.headline}
                  maxLength={110}
                  onChange={(event) => updateActiveSlide('headline', event.target.value)}
                />
              </label>
              <label>
                Isi / Deskripsi
                <textarea
                  rows={3}
                  value={activeSlideData.bodyText}
                  maxLength={280}
                  onChange={(event) => updateActiveSlide('bodyText', event.target.value)}
                />
              </label>
              <div className="field-grid">
                <label>
                  Badge
                  <input
                    type="text"
                    value={activeSlideData.badgeText}
                    maxLength={60}
                    onChange={(event) => updateActiveSlide('badgeText', event.target.value)}
                  />
                </label>
                <label>
                  Keywords (pisahkan dengan koma)
                  <input
                    type="text"
                    value={activeSlideData.keywords.join(', ')}
                    maxLength={245}
                    onChange={(event) =>
                      updateActiveSlide(
                        'keywords',
                        event.target.value
                          .split(',')
                          .map((keyword) => keyword.trim().slice(0, 40))
                          .filter(Boolean)
                          .slice(0, 6)
                      )
                    }
                  />
                </label>
              </div>
              <label>Warna Teks Slide</label>
              <TextColorControls
                value={activeSlideData.textColor}
                allowInherit
                onChange={(textColor) =>
                  updateActiveSlide('textColor', textColor)
                }
              />
              {activeSlideData.role === 'point' && (
                <div className="field-grid">
                  <label>
                    Variasi Layout
                    <select
                      value={activeSlideData.layoutVariant}
                      onChange={(event) =>
                        updateActiveSlide(
                          'layoutVariant',
                          event.target.value as CarouselProject['slides'][number]['layoutVariant']
                        )
                      }
                    >
                      <option value="classic">Classic</option>
                      <option value="split_card">Split Card</option>
                      <option value="minimal_quote">Minimal Quote</option>
                      <option value="stat_focus">Stat Focus</option>
                      <option value="checklist">Checklist</option>
                    </select>
                  </label>
                  <label>
                    Ikon Kontekstual
                    <select
                      value={activeSlideData.icon ?? 'sparkles'}
                      onChange={(event) => updateActiveSlide('icon', event.target.value)}
                    >
                      {ICON_NAMES.map((icon) => (
                        <option key={icon} value={icon}>
                          {icon}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              )}
            </section>
          )}
          <div className="export-row">
            <div>
              <strong>Resolusi {size.width}×{size.height}</strong>
              {exporting && <div className="progress"><div style={{ width: `${exportProgress}%` }} /></div>}
            </div>
            {exporting ? (
              <button className="cancel-export" type="button" onClick={cancelExport}>
                <XCircle size={18} /> Batalkan Ekspor
              </button>
            ) : (
              <button className="export" type="button" onClick={() => void exportAll()}>
                <Download size={18} /> Ekspor Semua Slide (ZIP)
              </button>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}

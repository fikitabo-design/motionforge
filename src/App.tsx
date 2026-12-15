import { useEffect, useRef, useState } from 'react';
import { Download, Pause, Play, Sparkles, Upload, Volume2, VolumeX } from 'lucide-react';
import {
  CarouselProjectSchema,
  type CarouselProject,
} from './schema/carousel';
import { CAROUSEL_SIZES, preloadCarouselImages, renderSlideAtTime } from './engine/renderer';
import { exportCarouselZip } from './engine/exporter';
import { synthesizeCarouselAudio } from './engine/audioSynth';

const initialProject: CarouselProject = {
  aspectRatio: '4:5',
  fps: 30,
  brand: {
    handle: '@akunmu',
    primaryColor: '#0d9488',
    accentColor: '#facc15',
    bgColor: '#f8fafc',
    fontStyle: 'modern_bold',
  },
  character: { type: 'floating_robot' },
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
    },
  ],
};

function removeSolidWhiteBackground(dataUrl: string): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(dataUrl);
        return;
      }
      ctx.drawImage(img, 0, 0);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const d = imageData.data;
      const bgR = d[0];
      const bgG = d[1];
      const bgB = d[2];
      const isLightBg = bgR > 235 && bgG > 235 && bgB > 235;

      if (isLightBg) {
        for (let i = 0; i < d.length; i += 4) {
          if (d[i] > 238 && d[i + 1] > 238 && d[i + 2] > 238) {
            d[i + 3] = 0;
          }
        }
        ctx.putImageData(imageData, 0, 0);
      }
      resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

export function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const audioSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const audioSessionRef = useRef(0);

  const [project, setProject] = useState<CarouselProject>(initialProject);
  const [script, setScript] = useState('buatkan isinya tentang: cara membuat konten edukasi yang mudah dipahami');
  const [slideCount, setSlideCount] = useState(5);
  const [activeSlide, setActiveSlide] = useState(0);
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);

  const killAudioImmediately = () => {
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
  };

  useEffect(() => {
    void preloadCarouselImages(project);
  }, [project.brand.logoDataUrl, project.character.customImageUrl, project.character.type]);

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
    if (!playing || !project.audio.enabled) return;

    const currentSession = audioSessionRef.current;
    const duration = project.slides[activeSlide]?.duration ?? 6;

    const startPreviewAudio = async () => {
      try {
        const buffer = await synthesizeCarouselAudio(duration, project.audio.mood, 1);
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
        source.start(0, time % duration);
        audioSourceRef.current = source;
      } catch {
        // Menunggu interaksi klik pertama user
      }
    };

    void startPreviewAudio();
    return () => {
      killAudioImmediately();
    };
  }, [playing, project.audio.enabled, project.audio.mood, activeSlide]);

  useEffect(() => {
    if (!playing) return;
    let last = performance.now();
    const duration = project.slides[activeSlide]?.duration ?? 6;
    const tick = (now: number) => {
      const delta = (now - last) / 1000;
      last = now;
      setTime((previous) => {
        const next = previous + delta;
        return next >= duration ? 0 : next;
      });
      animationRef.current = requestAnimationFrame(tick);
    };
    animationRef.current = requestAnimationFrame(tick);
    return () => {
      if (animationRef.current) cancelAnimationFrame(animationRef.current);
    };
  }, [playing, activeSlide, project.slides]);

  const updateBrand = <K extends keyof CarouselProject['brand']>(key: K, value: CarouselProject['brand'][K]) => {
    setProject((current) => ({ ...current, brand: { ...current.brand, [key]: value } }));
  };

  const updateCharacter = <K extends keyof CarouselProject['character']>(key: K, value: CarouselProject['character'][K]) => {
    setProject((current) => ({ ...current, character: { ...current.character, [key]: value } }));
  };

  const updateAudio = <K extends keyof CarouselProject['audio']>(key: K, value: CarouselProject['audio'][K]) => {
    if (key === 'enabled' && value === false) {
      killAudioImmediately();
    }
    setProject((current) => ({ ...current, audio: { ...current.audio, [key]: value } }));
  };

  const readImage = async (file: File | undefined, target: 'brand' | 'character') => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setNotice('File harus berupa gambar PNG/JPG.');
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result !== 'string') return;
      if (target === 'brand') {
        updateBrand('logoDataUrl', reader.result);
        setNotice('Logo brand berhasil dipasang di header.');
      } else {
        const cleanedPng = await removeSolidWhiteBackground(reader.result);
        setProject((current) => ({
          ...current,
          character: { type: 'custom_image', customImageUrl: cleanedPng },
        }));
        setNotice('Maskot PNG kustom diaktifkan.');
      }
    };
    reader.readAsDataURL(file);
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
        ? 'floating_robot'
        : project.character.type;

    if (!detectedAudioEnabled) killAudioImmediately();

    try {
      const response = await fetch('/api/generate-carousel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          script,
          slideCount,
          aspectRatio: project.aspectRatio,
          brand: project.brand,
          character: { ...project.character, type: detectedCharType },
          audio: { ...project.audio, enabled: detectedAudioEnabled, mood: detectedMood },
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Gagal membuat carousel');
      const generated = CarouselProjectSchema.parse({
        ...data.project,
        brand: project.brand,
        character: { ...project.character, type: detectedCharType },
        audio: { ...project.audio, enabled: detectedAudioEnabled, mood: detectedMood },
      });
      setProject(generated);
      setActiveSlide(0);
      setTime(0);
      setNotice(`Carousel ${generated.slides.length} slide berhasil dibuat.`);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Gagal membuat carousel.');
    } finally {
      setGenerating(false);
    }
  };

  const exportAll = async () => {
    setExporting(true);
    setExportProgress(0);
    setNotice(null);
    try {
      const blob = await exportCarouselZip(project, {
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
      setNotice(error instanceof Error ? `Gagal ekspor: ${error.message}` : 'Gagal ekspor paket.');
    } finally {
      setExporting(false);
    }
  };

  const handleTogglePlay = async () => {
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

  const duration = project.slides[activeSlide]?.duration ?? 6;
  const size = CAROUSEL_SIZES[project.aspectRatio];
  const previewStyle = project.aspectRatio === '9:16'
    ? { aspectRatio: '9 / 16', maxHeight: '78vh' }
    : project.aspectRatio === '1:1'
      ? { aspectRatio: '1 / 1', maxWidth: '78vh' }
      : { aspectRatio: '4 / 5', maxWidth: '62vh' };

  return (
    <div className="studio">
      <header className="topbar">
        <div className="brandmark"><span>MF</span><strong>MotionForge</strong></div>
        <span className="subtitle">AI Carousel Studio</span>
      </header>

      {notice && <div className="notice">{notice}</div>}

      <main className="workspace">
        <aside className="left-panel">
          <section>
            <h2>Konten</h2>
            <label>Naskah / Topik</label>
            <textarea value={script} onChange={(event) => setScript(event.target.value)} rows={6} />
            <div className="field-grid">
              <div>
                <label>Jumlah slide</label>
                <input type="number" min={3} max={12} value={slideCount} onChange={(event) => setSlideCount(Math.max(3, Math.min(12, Number(event.target.value))))} />
              </div>
              <div>
                <label>Rasio</label>
                <select value={project.aspectRatio} onChange={(event) => setProject((current) => ({ ...current, aspectRatio: event.target.value as CarouselProject['aspectRatio'] }))}>
                  <option value="4:5">4:5 · 1080×1350</option>
                  <option value="9:16">9:16 · 1080×1920</option>
                  <option value="1:1">1:1 · 1080×1080</option>
                </select>
              </div>
            </div>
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
              <option value="none">Tanpa karakter</option>
              <option value="floating_robot">Robot melayang</option>
              <option value="custom_image">Upload maskot PNG</option>
            </select>
            <label className="upload" style={{ marginTop: '8px' }}>
              <Upload size={16} /> {project.character.customImageUrl ? 'Ganti gambar maskot PNG' : 'Upload gambar maskot (PNG/JPG)'}
              <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => void readImage(event.target.files?.[0], 'character')} />
            </label>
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

          <button className="primary" disabled={generating} onClick={() => void generateCarousel()}>
            <Sparkles size={18} /> {generating ? 'Menyusun storyboard...' : 'Generate Carousel'}
          </button>
        </aside>

        <section className="preview-panel">
          <div className="canvas-shell" style={previewStyle}>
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
          <div className="export-row">
            <div>
              <strong>Resolusi {size.width}×{size.height}</strong>
              {exporting && <div className="progress"><div style={{ width: `${exportProgress}%` }} /></div>}
            </div>
            <button className="export" disabled={exporting} onClick={() => void exportAll()}>
              <Download size={18} /> {exporting ? `Merender ${exportProgress}%` : 'Ekspor Semua Slide (ZIP)'}
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}

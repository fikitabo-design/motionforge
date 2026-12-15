import JSZip from 'jszip';
import { ArrayBufferTarget, Muxer } from 'mp4-muxer';
import { synthesizeCarouselAudio } from './audioSynth';
import { CAROUSEL_SIZES, preloadCarouselImages, renderSlideAtTime } from './renderer';
import type { CarouselProject } from '../schema/carousel';

export type ExportOptions = {
  onProgress?: (slideNumber: number, percent: number) => void;
};

async function findSupportedH264Config(width: number, height: number): Promise<VideoEncoderConfig> {
  // Profil H.264 Level 4.0 - 4.2 mendukung resolusi penuh 1080x1350 dan 1080x1920
  const codecs = [
    'avc1.420028', // Baseline Level 4.0
    'avc1.4d4028', // Main Level 4.0
    'avc1.640028', // High Level 4.0
    'avc1.42E028', // Constrained Baseline Level 4.0
    'avc1.64002a', // High Level 4.2
    'avc1.42001f', // Fallback Level 3.1
  ];

  const accelerations: HardwarePreference[] = ['no-preference', 'prefer-software', 'prefer-hardware'];

  for (const hardwareAcceleration of accelerations) {
    for (const codec of codecs) {
      try {
        const support = await VideoEncoder.isConfigSupported({
          codec,
          width,
          height,
          framerate: 30,
          bitrate: 6_000_000,
          hardwareAcceleration,
        });
        if (support.supported && support.config) {
          return support.config;
        }
      } catch {
        // Lanjut ke kandidat codec berikutnya
      }
    }
  }

  throw new Error('Encoder H.264 tidak didukung pada resolusi ini di browser kamu. Pastikan MS Edge/Chrome versi terbaru aktif.');
}

async function encodeSlide(
  project: CarouselProject,
  slideIndex: number,
  includeAudio: boolean
): Promise<ArrayBuffer> {
  if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') {
    throw new Error('Browser ini tidak mendukung WebCodecs untuk ekspor MP4.');
  }

  const size = CAROUSEL_SIZES[project.aspectRatio];
  const canvas = document.createElement('canvas');
  canvas.width = size.width;
  canvas.height = size.height;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('Canvas 2D tidak tersedia.');

  const videoConfig = await findSupportedH264Config(size.width, size.height);

  let audioEncoder: AudioEncoder | null = null;
  let audioBuffer: AudioBuffer | null = null;
  let hasAudioTrack = false;

  if (includeAudio && project.audio.enabled && typeof AudioEncoder !== 'undefined' && typeof AudioData !== 'undefined') {
    try {
      const support = await AudioEncoder.isConfigSupported({
        codec: 'mp4a.40.2',
        numberOfChannels: 2,
        sampleRate: 44100,
        bitrate: 128_000,
      });
      if (support.supported && support.config) {
        audioBuffer = await synthesizeCarouselAudio(project.slides[slideIndex].duration, project.audio.mood, 1);
        if (audioBuffer) {
          hasAudioTrack = true;
        }
      }
    } catch {
      hasAudioTrack = false;
    }
  }

  const target = new ArrayBufferTarget();
  const muxer = new Muxer({
    target,
    fastStart: 'in-memory',
    firstTimestampBehavior: 'offset',
    video: { codec: 'avc', width: size.width, height: size.height, frameRate: 30 },
    ...(hasAudioTrack ? { audio: { codec: 'aac', numberOfChannels: 2, sampleRate: 44100 } } : {}),
  });

  if (hasAudioTrack && audioBuffer) {
    const support = await AudioEncoder.isConfigSupported({
      codec: 'mp4a.40.2',
      numberOfChannels: 2,
      sampleRate: 44100,
      bitrate: 128_000,
    });
    if (support.supported && support.config) {
      audioEncoder = new AudioEncoder({
        output: (chunk, meta) => muxer.addAudioChunk(chunk, meta),
        error: (error) => {
          console.error('AudioEncoder error:', error);
        },
      });
      audioEncoder.configure(support.config);
    }
  }

  const videoEncoder = new VideoEncoder({
    output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
    error: (error) => {
      throw error;
    },
  });
  videoEncoder.configure(videoConfig);

  if (audioEncoder && audioBuffer) {
    const frameSize = 1024;
    for (let offset = 0; offset < audioBuffer.length; offset += frameSize) {
      const remaining = Math.min(frameSize, audioBuffer.length - offset);
      const data = new Float32Array(remaining * 2);
      const left = audioBuffer.getChannelData(0);
      const right = audioBuffer.numberOfChannels > 1 ? audioBuffer.getChannelData(1) : left;
      for (let i = 0; i < remaining; i++) {
        data[i] = left[offset + i];
        data[remaining + i] = right[offset + i];
      }
      const audioData = new AudioData({
        format: 'f32-planar',
        sampleRate: 44100,
        numberOfFrames: remaining,
        numberOfChannels: 2,
        timestamp: Math.round((offset / 44100) * 1_000_000),
        data,
        transfer: [data.buffer],
      });
      audioEncoder.encode(audioData);
      audioData.close();
    }
  }

  const slide = project.slides[slideIndex];
  const frameCount = Math.ceil(slide.duration * 30);
  for (let frame = 0; frame < frameCount; frame++) {
    const time = frame / 30;
    renderSlideAtTime(ctx, project, slideIndex, time);
    const encodedFrame = new VideoFrame(canvas, {
      timestamp: Math.round((frame * 1_000_000) / 30),
      duration: Math.round(1_000_000 / 30),
    });
    videoEncoder.encode(encodedFrame, { keyFrame: frame % 60 === 0 });
    encodedFrame.close();
  }

  if (audioEncoder) {
    await audioEncoder.flush();
    audioEncoder.close();
  }
  await videoEncoder.flush();
  videoEncoder.close();
  muxer.finalize();
  return target.buffer;
}

export async function exportCarouselZip(
  project: CarouselProject,
  options: ExportOptions = {}
): Promise<Blob> {
  await preloadCarouselImages(project);
  const zip = new JSZip();
  const totalTasks = project.slides.length * (project.audio.includeSilentVersion ? 2 : 1);
  let completedTasks = 0;

  for (let index = 0; index < project.slides.length; index++) {
    const data = await encodeSlide(project, index, true);
    zip.file(`Slide_${index + 1}.mp4`, data);
    completedTasks++;
    options.onProgress?.(index + 1, Math.round((completedTasks / totalTasks) * 100));
  }

  if (project.audio.includeSilentVersion) {
    const silentFolder = zip.folder('tanpa_suara');
    for (let index = 0; index < project.slides.length; index++) {
      const data = await encodeSlide(project, index, false);
      silentFolder?.file(`Slide_${index + 1}.mp4`, data);
      completedTasks++;
      options.onProgress?.(index + 1, Math.round((completedTasks / totalTasks) * 100));
    }
  }
  return zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } });
}

import JSZip from 'jszip';
import { ArrayBufferTarget, Muxer } from 'mp4-muxer';
import { synthesizeCarouselAudio } from './audioSynth';
import { CAROUSEL_SIZES, preloadCarouselImages, renderSlideAtTime } from './renderer';
import type { CarouselProject } from '../schema/carousel';

export type ExportOptions = {
  signal?: AbortSignal;
  onProgress?: (slideNumber: number, percent: number) => void;
};

function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) {
    throw new DOMException('Ekspor dibatalkan.', 'AbortError');
  }
}

function closeEncoder(encoder: VideoEncoder | AudioEncoder | null): void {
  if (encoder && encoder.state !== 'closed') {
    encoder.close();
  }
}

async function findSupportedH264Config(
  width: number,
  height: number,
  signal?: AbortSignal
): Promise<VideoEncoderConfig> {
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
        throwIfAborted(signal);
        const support = await VideoEncoder.isConfigSupported({
          codec,
          width,
          height,
          framerate: 30,
          bitrate: 6_000_000,
          hardwareAcceleration,
        });
        if (support.supported && support.config) {
          throwIfAborted(signal);
          return support.config;
        }
      } catch (error) {
        if (signal?.aborted) {
          throw error instanceof DOMException && error.name === 'AbortError'
            ? error
            : new DOMException('Ekspor dibatalkan.', 'AbortError');
        }
        // Lanjut ke kandidat codec berikutnya
      }
    }
  }

  throw new Error('Encoder H.264 tidak didukung pada resolusi ini di browser kamu. Pastikan MS Edge/Chrome versi terbaru aktif.');
}

async function encodeSlide(
  project: CarouselProject,
  slideIndex: number,
  includeAudio: boolean,
  signal?: AbortSignal
): Promise<ArrayBuffer> {
  throwIfAborted(signal);
  if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') {
    throw new Error('Browser ini tidak mendukung WebCodecs untuk ekspor MP4.');
  }

  const size = CAROUSEL_SIZES[project.aspectRatio];
  const canvas = document.createElement('canvas');
  canvas.width = size.width;
  canvas.height = size.height;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('Canvas 2D tidak tersedia.');

  const videoConfig = await findSupportedH264Config(size.width, size.height, signal);

  let audioEncoder: AudioEncoder | null = null;
  let videoEncoder: VideoEncoder | null = null;
  let audioBuffer: AudioBuffer | null = null;
  let audioConfig: AudioEncoderConfig | null = null;
  let hasAudioTrack = false;
  let encoderError: Error | null = null;

  if (includeAudio && project.audio.enabled && typeof AudioEncoder !== 'undefined' && typeof AudioData !== 'undefined') {
    try {
      throwIfAborted(signal);
      const support = await AudioEncoder.isConfigSupported({
        codec: 'mp4a.40.2',
        numberOfChannels: 2,
        sampleRate: 44100,
        bitrate: 128_000,
      });
      if (support.supported && support.config) {
        audioConfig = support.config;
        audioBuffer = await synthesizeCarouselAudio(project.slides[slideIndex].duration, project.audio.mood, 1);
        throwIfAborted(signal);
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

  try {
    if (hasAudioTrack && audioBuffer && audioConfig) {
      audioEncoder = new AudioEncoder({
        output: (chunk, meta) => muxer.addAudioChunk(chunk, meta),
        error: (error) => {
          encoderError = error;
        },
      });
      audioEncoder.configure(audioConfig);
    }

    videoEncoder = new VideoEncoder({
      output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
      error: (error) => {
        encoderError = error;
      },
    });
    videoEncoder.configure(videoConfig);

    if (audioEncoder && audioBuffer) {
      const frameSize = 1024;
      for (let offset = 0; offset < audioBuffer.length; offset += frameSize) {
        throwIfAborted(signal);
        const remaining = Math.min(frameSize, audioBuffer.length - offset);
        const data = new Float32Array(remaining * 2);
        const left = audioBuffer.getChannelData(0);
        const right = audioBuffer.numberOfChannels > 1 ? audioBuffer.getChannelData(1) : left;
        for (let index = 0; index < remaining; index++) {
          data[index] = left[offset + index];
          data[remaining + index] = right[offset + index];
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
        try {
          audioEncoder.encode(audioData);
        } finally {
          audioData.close();
        }
        if (encoderError) throw encoderError;
      }
    }

    const slide = project.slides[slideIndex];
    const frameCount = Math.ceil(slide.duration * 30);
    for (let frame = 0; frame < frameCount; frame++) {
      throwIfAborted(signal);
      const time = frame / 30;
      renderSlideAtTime(ctx, project, slideIndex, time);
      const encodedFrame = new VideoFrame(canvas, {
        timestamp: Math.round((frame * 1_000_000) / 30),
        duration: Math.round(1_000_000 / 30),
      });
      try {
        videoEncoder.encode(encodedFrame, { keyFrame: frame % 60 === 0 });
      } finally {
        encodedFrame.close();
      }
      if (encoderError) throw encoderError;
    }

    throwIfAborted(signal);
    if (audioEncoder) await audioEncoder.flush();
    if (encoderError) throw encoderError;
    await videoEncoder.flush();
    if (encoderError) throw encoderError;
    throwIfAborted(signal);
    muxer.finalize();
    return target.buffer;
  } finally {
    closeEncoder(audioEncoder);
    closeEncoder(videoEncoder);
  }
}

export async function exportCarouselZip(
  project: CarouselProject,
  options: ExportOptions = {}
): Promise<Blob> {
  throwIfAborted(options.signal);
  if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') {
    throw new Error(
      'Browser ini tidak mendukung WebCodecs untuk ekspor MP4. Gunakan Chrome atau Edge versi terbaru.'
    );
  }

  await preloadCarouselImages(project);
  throwIfAborted(options.signal);
  const zip = new JSZip();
  const totalTasks = project.slides.length * (project.audio.includeSilentVersion ? 2 : 1);
  let completedTasks = 0;

  for (let index = 0; index < project.slides.length; index++) {
    throwIfAborted(options.signal);
    const data = await encodeSlide(project, index, true, options.signal);
    zip.file(`Slide_${index + 1}.mp4`, data);
    completedTasks++;
    options.onProgress?.(index + 1, Math.round((completedTasks / totalTasks) * 100));
  }

  if (project.audio.includeSilentVersion) {
    const silentFolder = zip.folder('tanpa_suara');
    for (let index = 0; index < project.slides.length; index++) {
      throwIfAborted(options.signal);
      const data = await encodeSlide(project, index, false, options.signal);
      silentFolder?.file(`Slide_${index + 1}.mp4`, data);
      completedTasks++;
      options.onProgress?.(index + 1, Math.round((completedTasks / totalTasks) * 100));
    }
  }
  throwIfAborted(options.signal);
  const blob = await zip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });
  throwIfAborted(options.signal);
  return blob;
}

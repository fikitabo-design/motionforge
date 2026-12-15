import type { AspectRatio, SceneElement, SceneSpec } from '../schema/sceneSpec';
import { preloadSceneFonts } from './fonts';
import { preloadSceneImages, renderSceneFrame } from './renderer';
import { createSceneTimeline, type ComputedElementState } from './timeline';

export type VideoExportFormat = 'mp4' | 'webm';

export interface VideoExportResult {
  blob: Blob;
  format: VideoExportFormat;
  warning?: string;
}

export interface VideoExportOptions {
  signal: AbortSignal;
  onProgress: (progress: number) => void;
}

const EXPORT_DIMENSIONS: Record<AspectRatio, { width: number; height: number }> = {
  '16:9': { width: 1920, height: 1080 },
  '9:16': { width: 1080, height: 1920 },
  '1:1': { width: 1080, height: 1080 },
  '4:5': { width: 1080, height: 1350 },
};

const MAX_ENCODER_QUEUE_SIZE = 4;
const AVC_CODECS = ['avc1.640034', 'avc1.640033', 'avc1.640028', 'avc1.4d001f', 'avc1.42001f'];

export function getVideoExportDimensions(aspectRatio: AspectRatio): { width: number; height: number } {
  return EXPORT_DIMENSIONS[aspectRatio];
}

export function getVideoExportFrameCount(durationMs: number, fps: number): number {
  return Math.ceil((durationMs * fps) / 1000);
}

export function getVideoFrameTiming(
  frameIndex: number,
  durationMs: number,
  fps: number
): { timestampUs: number; durationUs: number; timeMs: number } {
  const timestampUs = Math.round((frameIndex * 1_000_000) / fps);
  const nextTimestampUs = Math.min(
    Math.round(((frameIndex + 1) * 1_000_000) / fps),
    durationMs * 1000
  );
  return {
    timestampUs,
    durationUs: Math.max(1, nextTimestampUs - timestampUs),
    timeMs: (frameIndex / fps) * 1000,
  };
}

function throwIfAborted(signal: AbortSignal): void {
  if (signal.aborted) {
    throw new DOMException('Ekspor dibatalkan.', 'AbortError');
  }
}

function waitForAbortable<T>(promise: Promise<T>, signal: AbortSignal): Promise<T> {
  if (signal.aborted) {
    return Promise.reject(new DOMException('Ekspor dibatalkan.', 'AbortError'));
  }

  return new Promise<T>((resolve, reject) => {
    const cleanup = () => signal.removeEventListener('abort', onAbort);
    const onAbort = () => {
      cleanup();
      reject(new DOMException('Ekspor dibatalkan.', 'AbortError'));
    };

    signal.addEventListener('abort', onAbort, { once: true });
    promise.then(
      (value) => {
        cleanup();
        resolve(value);
      },
      (error: unknown) => {
        cleanup();
        reject(error);
      }
    );
  });
}

function collectFonts(elements: SceneElement[]): string[] {
  const fonts: string[] = [];
  for (const element of elements) {
    if (element.style?.fontFamily) fonts.push(element.style.fontFamily);
    if (element.type === 'group') fonts.push(...collectFonts(element.children));
  }
  return fonts;
}

async function prepareAssets(scene: SceneSpec, signal: AbortSignal): Promise<void> {
  throwIfAborted(signal);
  await Promise.all([
    preloadSceneFonts(collectFonts(scene.elements)),
    preloadSceneImages(scene, { failOnError: true }),
  ]);
  throwIfAborted(signal);
}

function createExportCanvas(scene: SceneSpec): {
  canvas: HTMLCanvasElement;
  context: CanvasRenderingContext2D;
} {
  const { width, height } = getVideoExportDimensions(scene.meta.aspectRatio);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', { alpha: scene.canvas.background.type === 'transparent' });
  if (!context) {
    throw new Error('Browser tidak dapat membuat konteks Canvas 2D untuk ekspor.');
  }
  return { canvas, context };
}

function drawExportFrame(
  context: CanvasRenderingContext2D,
  scene: SceneSpec,
  states: Map<string, ComputedElementState>,
  width: number,
  height: number
): void {
  context.setTransform(
    width / scene.canvas.width,
    0,
    0,
    height / scene.canvas.height,
    0,
    0
  );
  renderSceneFrame(context, scene, states);
}

async function waitForEncoderCapacity(encoder: VideoEncoder, signal: AbortSignal): Promise<void> {
  if (encoder.encodeQueueSize < MAX_ENCODER_QUEUE_SIZE) return;

  await new Promise<void>((resolve, reject) => {
    const cleanup = () => {
      encoder.removeEventListener('dequeue', onDequeue);
      signal.removeEventListener('abort', onAbort);
    };
    const onDequeue = () => {
      if (encoder.encodeQueueSize < MAX_ENCODER_QUEUE_SIZE) {
        cleanup();
        resolve();
      }
    };
    const onAbort = () => {
      cleanup();
      reject(new DOMException('Ekspor dibatalkan.', 'AbortError'));
    };

    encoder.addEventListener('dequeue', onDequeue);
    signal.addEventListener('abort', onAbort, { once: true });
    onDequeue();
  });
}

async function findSupportedAvcConfig(
  width: number,
  height: number,
  fps: number
): Promise<VideoEncoderConfig | null> {
  if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') return null;

  const configBase = {
    width,
    height,
    framerate: fps,
    bitrate: Math.min(20_000_000, Math.round(width * height * fps * 0.1)),
    avc: { format: 'avc' as const },
  };

  for (const codec of AVC_CODECS) {
    try {
      const config = { ...configBase, codec };
      if ((await VideoEncoder.isConfigSupported(config)).supported) return config;
    } catch {
      // Try the next AVC profile before falling back to WebM.
    }
  }
  return null;
}

async function exportMp4(
  scene: SceneSpec,
  options: VideoExportOptions,
  config: VideoEncoderConfig
): Promise<VideoExportResult> {
  const { ArrayBufferTarget, Muxer } = await import('mp4-muxer');
  const { signal, onProgress } = options;
  const { canvas, context } = createExportCanvas(scene);
  const width = canvas.width;
  const height = canvas.height;
  const fps = scene.canvas.fps;
  const frameCount = getVideoExportFrameCount(scene.canvas.durationMs, fps);
  const target = new ArrayBufferTarget();
  const muxer = new Muxer({
    target,
    video: { codec: 'avc', width, height, frameRate: fps },
    fastStart: false,
  });
  const controller = createSceneTimeline(scene);
  let encoderFailure: Error | null = null;
  const encoder = new VideoEncoder({
    output: (chunk, metadata) => {
      try {
        muxer.addVideoChunk(chunk, metadata);
      } catch (error) {
        encoderFailure = error instanceof Error ? error : new Error('Gagal menggabungkan frame MP4.');
      }
    },
    error: (error) => {
      encoderFailure = error;
    },
  });

  try {
    encoder.configure(config);
    for (let frameIndex = 0; frameIndex < frameCount; frameIndex += 1) {
      throwIfAborted(signal);
      const timing = getVideoFrameTiming(frameIndex, scene.canvas.durationMs, fps);
      const states = controller.seek(timing.timeMs);
      drawExportFrame(context, scene, states, width, height);
      throwIfAborted(signal);
      const frame = new VideoFrame(canvas, {
        timestamp: timing.timestampUs,
        duration: timing.durationUs,
      });

      try {
        encoder.encode(frame, { keyFrame: frameIndex === 0 || frameIndex % (fps * 2) === 0 });
      } finally {
        frame.close();
      }

      onProgress(Math.min(99, Math.round(((frameIndex + 1) / frameCount) * 100)));
      await waitForEncoderCapacity(encoder, signal);
      if (encoderFailure) throw encoderFailure;
      await new Promise<void>((resolve) => setTimeout(resolve, 0));
    }

    throwIfAborted(signal);
    await waitForAbortable(encoder.flush(), signal);
    if (encoderFailure) throw encoderFailure;
    muxer.finalize();
    onProgress(100);
    return {
      blob: new Blob([target.buffer], { type: 'video/mp4' }),
      format: 'mp4',
    };
  } finally {
    controller.destroy();
    if (encoder.state !== 'closed') encoder.close();
  }
}

function delay(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      window.clearTimeout(timer);
      signal.removeEventListener('abort', onAbort);
      reject(new DOMException('Ekspor dibatalkan.', 'AbortError'));
    };
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

async function exportWebmFallback(
  scene: SceneSpec,
  options: VideoExportOptions
): Promise<VideoExportResult> {
  if (typeof MediaRecorder === 'undefined' || typeof HTMLCanvasElement.prototype.captureStream !== 'function') {
    throw new Error('Browser ini tidak mendukung WebCodecs maupun ekspor WebM melalui MediaRecorder.');
  }

  const { signal, onProgress } = options;
  const { canvas, context } = createExportCanvas(scene);
  const frameCount = getVideoExportFrameCount(scene.canvas.durationMs, scene.canvas.fps);
  const controller = createSceneTimeline(scene);
  let stream: MediaStream;
  try {
    stream = canvas.captureStream(0);
  } catch (error) {
    controller.destroy();
    throw new Error(
      `Browser gagal membuat stream Canvas untuk fallback WebM: ${
        error instanceof Error ? error.message : 'kesalahan tidak diketahui'
      }`
    );
  }
  let track = stream.getVideoTracks()[0] as CanvasCaptureMediaStreamTrack | undefined;
  const canRequestFrames = Boolean(track && typeof track.requestFrame === 'function');
  if (!canRequestFrames) {
    stream.getTracks().forEach((mediaTrack) => mediaTrack.stop());
    try {
      stream = canvas.captureStream(scene.canvas.fps);
    } catch (error) {
      controller.destroy();
      throw new Error(
        `Browser gagal membuat stream WebM otomatis: ${
          error instanceof Error ? error.message : 'kesalahan tidak diketahui'
        }`
      );
    }
    track = stream.getVideoTracks()[0] as CanvasCaptureMediaStreamTrack | undefined;
  }
  if (!track) {
    stream.getTracks().forEach((mediaTrack) => mediaTrack.stop());
    controller.destroy();
    throw new Error('Browser tidak dapat membuat stream Canvas untuk fallback WebM.');
  }

  const mimeType = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find((type) =>
    MediaRecorder.isTypeSupported(type)
  );
  if (!mimeType) {
    stream.getTracks().forEach((mediaTrack) => mediaTrack.stop());
    controller.destroy();
    throw new Error('Browser tidak menyediakan codec WebM yang didukung oleh MediaRecorder.');
  }

  const chunks: Blob[] = [];
  let recorder: MediaRecorder;
  try {
    recorder = new MediaRecorder(stream, { mimeType });
  } catch (error) {
    stream.getTracks().forEach((mediaTrack) => mediaTrack.stop());
    controller.destroy();
    throw new Error(
      `Browser gagal memulai MediaRecorder: ${
        error instanceof Error ? error.message : 'kesalahan tidak diketahui'
      }`
    );
  }
  const recordedBlob = new Promise<Blob>((resolve, reject) => {
    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) chunks.push(event.data);
    };
    recorder.onerror = () => reject(new Error('MediaRecorder gagal merekam fallback WebM.'));
    recorder.onstop = () => {
      if (signal.aborted) {
        reject(new DOMException('Ekspor dibatalkan.', 'AbortError'));
      } else {
        resolve(new Blob(chunks, { type: recorder.mimeType || 'video/webm' }));
      }
    };
  });

  try {
    recorder.start();
    for (let frameIndex = 0; frameIndex < frameCount; frameIndex += 1) {
      throwIfAborted(signal);
      const states = controller.seek((frameIndex / scene.canvas.fps) * 1000);
      drawExportFrame(context, scene, states, canvas.width, canvas.height);
      if (canRequestFrames) track.requestFrame();
      onProgress(Math.min(99, Math.round(((frameIndex + 1) / frameCount) * 100)));
      await delay(1000 / scene.canvas.fps, signal);
    }
    recorder.stop();
    const blob = await recordedBlob;
    onProgress(100);
    return {
      blob,
      format: 'webm',
      warning: 'WebM direkam melalui MediaRecorder secara waktu nyata; performa perangkat dapat memengaruhi kelancaran frame.',
    };
  } catch (error) {
    if (recorder.state !== 'inactive') recorder.stop();
    await recordedBlob.catch(() => undefined);
    throw error;
  } finally {
    controller.destroy();
    stream.getTracks().forEach((mediaTrack) => mediaTrack.stop());
  }
}

export async function exportSceneVideo(
  scene: SceneSpec,
  options: VideoExportOptions
): Promise<VideoExportResult> {
  const { signal } = options;
  throwIfAborted(signal);
  await prepareAssets(scene, signal);
  const dimensions = getVideoExportDimensions(scene.meta.aspectRatio);
  const config = await findSupportedAvcConfig(dimensions.width, dimensions.height, scene.canvas.fps);

  if (config) {
    try {
      return await exportMp4(scene, options, config);
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') throw error;
      options.onProgress(0);
      const fallback = await exportWebmFallback(scene, options);
      return {
        ...fallback,
        warning: `Ekspor MP4 gagal${error instanceof Error ? ` (${error.message})` : ''}. ${fallback.warning}`,
      };
    }
  }

  const result = await exportWebmFallback(scene, options);
  return {
    ...result,
    warning: 'MP4/WebCodecs tidak didukung browser ini. ' + result.warning,
  };
}

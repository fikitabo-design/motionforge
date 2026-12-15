import { describe, expect, it } from 'vitest';
import {
  getVideoExportDimensions,
  getVideoExportFrameCount,
  getVideoFrameTiming,
} from './videoExporter';

describe('video export helpers', () => {
  it('uses fixed output dimensions for each supported aspect ratio', () => {
    expect(getVideoExportDimensions('16:9')).toEqual({ width: 1920, height: 1080 });
    expect(getVideoExportDimensions('9:16')).toEqual({ width: 1080, height: 1920 });
    expect(getVideoExportDimensions('1:1')).toEqual({ width: 1080, height: 1080 });
    expect(getVideoExportDimensions('4:5')).toEqual({ width: 1080, height: 1350 });
  });

  it('calculates the frame count from duration and the exact target fps', () => {
    expect(getVideoExportFrameCount(4000, 30)).toBe(120);
    expect(getVideoExportFrameCount(2500, 24)).toBe(60);
    expect(getVideoExportFrameCount(1001, 30)).toBe(31);
  });

  it('creates monotonically increasing fixed-rate timestamps and clips the final frame', () => {
    const timings = Array.from({ length: 4 }, (_, index) => getVideoFrameTiming(index, 101, 30));

    expect(timings.map(({ timestampUs }) => timestampUs)).toEqual([0, 33333, 66667, 100000]);
    expect(timings.map(({ durationUs }) => durationUs)).toEqual([33333, 33334, 33333, 1000]);
    expect(timings.every(({ durationUs }) => durationUs > 0)).toBe(true);
  });
});

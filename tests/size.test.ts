import { describe, expect, it } from 'vitest';
import { cellsOf, coverWith, sizeOf } from '../src/presentation/theme/size';

describe('tamaños de pantalla', () => {
  it('trata como celular todo lo angosto', () => { for (const width of [320, 375, 390, 430, 699]) expect([sizeOf(width), cellsOf(width)]).toEqual(['phone', 2]); });
  it('cambia en tableta y computador', () => {
    expect([700, 768, 999].map(sizeOf)).toEqual(['tablet', 'tablet', 'tablet']);
    expect([1000, 1280, 2560].map(sizeOf)).toEqual(['desk', 'desk', 'desk']);
    expect([768, 1100, 1200].map(cellsOf)).toEqual([3, 3, 4]);
  });
  it('en el celular el paisaje usa dos franjas, como siempre', () => {
    for (const [width, height] of [[320, 568], [375, 812], [390, 844], [430, 932]] as const) {
      const scale = Math.max(width / 390, height / 844), left = (width - 390 * scale) / 2;
      expect(coverWith(390 * scale, left, width)).toEqual({ start: left, times: 2 });
    }
  });
  it('en pantallas anchas cubre todo aunque la franja esté corriendo', () => {
    for (const width of [768, 1000, 1280, 1920, 3440]) for (const strip of [390, 480, 663]) {
      const { start, times } = coverWith(strip, (width - 390) / 2, width);
      expect(start).toBeLessThanOrEqual(0);
      expect(start - strip + times * strip).toBeGreaterThanOrEqual(width);
    }
  });
});

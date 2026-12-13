/** @file scanLayout.test.ts — The largest A4 portrait rectangle that fits a given area. */
import { fitA4, A4_RATIO } from '../screens/scanLayout';

describe('fitA4', () => {
  it('is limited by the height in a wide area', () => {
    const r = fitA4(500, 600);
    expect(r.height).toBeCloseTo(600, 5);
    expect(r.width).toBeCloseTo(600 * 210 / 297, 5);
  });
  it('is limited by the width in a narrow area', () => {
    const r = fitA4(200, 800);
    expect(r.width).toBeCloseTo(200, 5);
    expect(r.height).toBeCloseTo(200 * 297 / 210, 5);
  });
  it('returns nothing for an empty or negative area', () => {
    expect(fitA4(0, 500)).toEqual({ width: 0, height: 0 });
    expect(fitA4(300, -1)).toEqual({ width: 0, height: 0 });
  });
  it('keeps the A4 ratio', () => {
    const r = fitA4(333, 777);
    expect(r.width / r.height).toBeCloseTo(A4_RATIO, 5);
    expect(A4_RATIO).toBeCloseTo(0.7071, 4);
  });
});

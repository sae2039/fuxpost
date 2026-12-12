/** @file ocrQuality.test.ts — Tests the OCR confidence estimate used when the engine gives none (spec P6, Kap. 11 Fehlerfälle). */
import { estimateOcrConfidence } from '../ocrQuality';

describe('estimateOcrConfidence', () => {
  it('is low for empty or very short text', () => {
    expect(estimateOcrConfidence('')).toBeLessThan(0.55);
    expect(estimateOcrConfidence('a b')).toBeLessThan(0.55);
  });
  it('is low for mostly garbage characters', () => {
    expect(estimateOcrConfidence('#~|}{^^°°;;;:::###@@@~~~|||}}}{{{^^^'.repeat(3))).toBeLessThan(0.55);
  });
  it('is high for normal letter text', () => {
    expect(estimateOcrConfidence('Bescheid über die Festsetzung der Kraftfahrzeugsteuer. Der Betrag ist bis zum 18.11.2026 zu entrichten.')).toBeGreaterThanOrEqual(0.8);
  });
});

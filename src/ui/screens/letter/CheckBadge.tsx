/** @file CheckBadge.tsx — Check state of one extracted value: "Bitte prüfen" under 0.80 confidence, else "Nicht geprüft", nothing once verified (spec H2, K2). */
import React from 'react';
import { Badge } from '../../components/Badge';

/** Confidence below which a value is marked "Bitte prüfen" (spec H2). */
const CHECK_THRESHOLD = 0.8;

/**
 * Renders the badge for an unchecked value.
 * @param props User confirmed; analysis confidence.
 */
export const CheckBadge = ({ verified, confidence }: { verified: boolean; confidence: number }) => {
  if (verified) return null;
  return confidence < CHECK_THRESHOLD ? <Badge text="Bitte prüfen" tone="warn" /> : <Badge text="Nicht geprüft" tone="neutral" />;
};

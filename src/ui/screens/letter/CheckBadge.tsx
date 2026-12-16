/** @file CheckBadge.tsx — Check state of one extracted value: "Bitte prüfen" under 0.80 confidence, else "Nicht geprüft", nothing once verified (spec H2, K2). */
import React from 'react';
import { Badge } from '../../components/Badge';
import { useT } from '../../i18n';

/** Confidence below which a value is marked "Bitte prüfen" (spec H2). */
const CHECK_THRESHOLD = 0.8;

/**
 * Renders the badge for an unchecked value.
 * @param props User confirmed; analysis confidence.
 */
export const CheckBadge = ({ verified, confidence }: { verified: boolean; confidence: number }) => {
  const t = useT();
  if (verified) return null;
  return confidence < CHECK_THRESHOLD ? <Badge text={t('check.review')} tone="warn" /> : <Badge text={t('check.notChecked')} tone="neutral" />;
};

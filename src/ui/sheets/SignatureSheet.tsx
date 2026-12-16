/** @file SignatureSheet.tsx — Draw the signature with the finger; it is stored locally and placed under every letter (spec P2). */
import { useT } from '../i18n';
import React from 'react';
import { useApp } from '../../state/AppContext';
import { BottomSheet } from '../components/BottomSheet';
import { BodyText } from '../components/Screen';
import { SignaturePad } from '../components/SignaturePad';

/**
 * Signature sheet.
 */
export const SignatureSheet = () => {
  const t = useT();
  const updateSettings = useApp((s) => s.updateSettings);
  const close = useApp((s) => s.closeSheet);
  const showToast = useApp((s) => s.showToast);

  /**
   * Stores the drawn signature.
   * @param path SVG path of the strokes.
   */
  const save = async (path: string) => {
    close();
    await updateSettings({ signaturePath: path });
    showToast(t('sig.saved'));
  };

  return (
    <BottomSheet title={t('sig.title')} fuxi="reply" onClose={close} testID="sheet-signature">
      <BodyText muted>{t('sig.hint')}</BodyText>
      <SignaturePad onSave={(p) => void save(p)} />
    </BottomSheet>
  );
};

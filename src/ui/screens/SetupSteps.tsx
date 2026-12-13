/** @file SetupSteps.tsx — The first three setup pages: name, address and signature; each page asks one thing. */
import React, { useState } from 'react';
import { useApp } from '../../state/AppContext';
import { WizardScreen } from '../components/WizardScreen';
import { ProfileFields } from '../components/ProfileFields';
import { SignaturePad } from '../components/SignaturePad';
import { useT } from '../i18n';
import type { Profile } from '../../domain/types';
import { validateProfile, type ProfilePart } from '../../domain/profile';

/** What every setup page gets from the assistant. */
export type StepProps = { step: number; total: number; onBack?: () => void; onNext: () => void };

/** Pages that edit the profile also get its form state. */
type FormStepProps = StepProps & { form: Profile; onChange: (p: Profile) => void; onSave: () => Promise<void> };

const NAME_PARTS: ProfilePart[] = ['firstName', 'lastName'];
const ADDRESS_PARTS: ProfilePart[] = ['street', 'zip', 'place'];

/**
 * Page with profile fields: Weiter checks them (errors stand at the fields), saves and goes on.
 * @param props Step data, form, the parts to ask and the texts.
 */
const FieldsStep = ({ form, onChange, onSave, onNext, parts, title, text, later, ...frame }: FormStepProps & { parts: ProfilePart[]; title: string; text: string; later?: string }) => {
  const t = useT();
  const [tried, setTried] = useState(false);
  const errors = validateProfile(form, parts);

  /** Saves and goes on when all asked fields are valid. */
  const submit = async () => {
    setTried(true);
    if (Object.values(errors).some(Boolean)) return;
    await onSave();
    onNext();
  };

  return (
    <WizardScreen
      testID="screen-setup"
      {...frame}
      title={title}
      text={text}
      primary={{ label: t('common.next'), onPress: () => void submit() }}
      secondary={later ? { label: later, onPress: onNext } : undefined}
    >
      <ProfileFields form={form} onChange={onChange} errors={tried ? errors : undefined} parts={parts} />
    </WizardScreen>
  );
};

/**
 * Page 1: first and last name (from Google when it sent them).
 * @param props Step data and the profile form.
 */
export const NameStep = (props: FormStepProps) => {
  const t = useT();
  return <FieldsStep {...props} parts={NAME_PARTS} title={t('setup.nameTitle')} text={t('setup.nameText')} />;
};

/**
 * Page 2: address; can be skipped.
 * @param props Step data and the profile form.
 */
export const AddressStep = (props: FormStepProps) => {
  const t = useT();
  return <FieldsStep {...props} parts={ADDRESS_PARTS} title={t('setup.addressTitle')} text={t('setup.addressText')} later={t('setup.later')} />;
};

/**
 * Page 3: signature; drawing it saves and goes on, "Später" skips.
 * @param props Step data.
 */
export const SignatureStep = ({ onNext, ...frame }: StepProps) => {
  const t = useT();
  const updateSettings = useApp((s) => s.updateSettings);
  const stored = useApp((s) => s.settings.signaturePath);
  return (
    <WizardScreen
      testID="screen-setup"
      {...frame}
      title={t('setup.signatureTitle')}
      text={t('setup.signatureText')}
      primary={{ label: t('common.next'), onPress: onNext, disabled: !stored }}
      secondary={{ label: t('setup.later'), onPress: onNext }}
    >
      <SignaturePad onSave={(path) => void updateSettings({ signaturePath: path }).then(onNext)} />
    </WizardScreen>
  );
};

/** @file SetupAssistant.tsx — After the first sign-in: one question per page (name, address, signature, privacy, AI, start); the reached page is stored, so an interrupted setup continues there. */
import React, { useState } from 'react';
import { useApp } from '../../state/AppContext';
import { NameStep, AddressStep, SignatureStep, type StepProps } from './SetupSteps';
import { PrivacyStep, AiStep, StartStep } from './SetupFinalSteps';
import { AiConnectAssistant } from './AiConnectScreen';
import { composeProfile, normalizeProfile } from '../../domain/profile';
import { SETUP_STEPS } from '../../domain/types';

/**
 * The setup pages in order; the form values live here, so "Zurück" keeps them.
 */
export const SetupAssistant = () => {
  const stored = useApp((s) => s.settings);
  const setSetupStep = useApp((s) => s.setSetupStep);
  const updateSettings = useApp((s) => s.updateSettings);
  const finishOnboarding = useApp((s) => s.finishOnboarding);
  const [form, setForm] = useState(() => normalizeProfile(stored.profile));
  const [connecting, setConnecting] = useState(false);
  const index = SETUP_STEPS.indexOf(stored.setupStep);
  const total = SETUP_STEPS.length;

  /** Stores the trimmed profile. */
  const save = () => updateSettings({
    profile: composeProfile({ ...form, firstName: form.firstName.trim(), lastName: form.lastName.trim(), street: form.street.trim(), zip: form.zip.trim(), place: form.place.trim() }),
  });
  /** Goes to the page after this one, or ends the setup after the last. */
  const next = () => (index + 1 < total ? void setSetupStep(SETUP_STEPS[index + 1] ?? 'name') : void finishOnboarding(null, true));
  const frame: StepProps = { step: index + 1, total, onBack: index > 0 ? () => void setSetupStep(SETUP_STEPS[index - 1] ?? 'name') : undefined, onNext: next };
  const formProps = { ...frame, form, onChange: setForm, onSave: save };

  if (connecting) return <AiConnectAssistant onDone={() => setConnecting(false)} onExit={() => setConnecting(false)} canPreview={false} />;
  switch (stored.setupStep) {
    case 'name': return <NameStep {...formProps} />;
    case 'address': return <AddressStep {...formProps} />;
    case 'signature': return <SignatureStep {...frame} />;
    case 'privacy': return <PrivacyStep {...frame} />;
    case 'ai': return <AiStep {...frame} onConnect={() => setConnecting(true)} />;
    default: return <StartStep {...frame} />;
  }
};

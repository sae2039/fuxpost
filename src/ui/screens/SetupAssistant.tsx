/** @file SetupAssistant.tsx — After the first sign-in: personal data (required), signature and AI connection (each with "Später"), then straight to the scan page. */
import React, { useState } from 'react';
import { DataStep, SignatureStep, AiStep } from './SetupSteps';
import { AiConnectAssistant } from './AiConnectScreen';

type Step = 'data' | 'signature' | 'ai' | 'aiConnect';

/**
 * Three-step setup; the personal data are required, signature and AI can wait.
 */
export const SetupAssistant = () => {
  const [step, setStep] = useState<Step>('data');
  if (step === 'data') return <DataStep onDone={() => setStep('signature')} />;
  if (step === 'signature') return <SignatureStep onDone={() => setStep('ai')} />;
  if (step === 'aiConnect') return <AiConnectAssistant onDone={() => setStep('ai')} onExit={() => setStep('ai')} canPreview={false} />;
  return <AiStep onConnect={() => setStep('aiConnect')} />;
};

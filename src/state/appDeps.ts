/** @file appDeps.ts — Everything the app needs at runtime: service dependencies plus the capture and unlock ports. */
import type { ServiceDeps } from '../services/deps';
import type { ScannerPort, DocumentPickerPort, BiometricsPort, CameraPort } from '../platform/ports';

/** Dependencies of the whole app (real in App.tsx, fakes in tests). */
export type AppDeps = ServiceDeps & {
  camera: CameraPort;
  scanner: ScannerPort;
  picker: DocumentPickerPort;
  biometrics: BiometricsPort;
  /** The data key K of this session (opens database and page images); never stored. */
  dataKey: Uint8Array;
};

/** @file testAppDeps.ts — App dependencies made of fakes and an in-memory database, for UI and store tests. */
import { createServiceTestDeps, type TestServiceDeps } from '../../services/testing/testDeps';
import { FakeScanner, FakeDocumentPicker, FakeBiometrics, FakeCamera } from '../../platform/fakes';
import type { AppDeps } from '../appDeps';

/** App dependencies with inspectable fakes. */
export type TestAppDeps = AppDeps & TestServiceDeps & { scanner: FakeScanner; picker: FakeDocumentPicker; biometrics: FakeBiometrics; camera: FakeCamera };

/**
 * Creates fresh app test dependencies (clock fixed to 15.11.2026 09:00).
 */
export const createTestDependencies = async (): Promise<TestAppDeps> => ({
  ...(await createServiceTestDeps()),
  camera: new FakeCamera(),
  scanner: new FakeScanner(),
  picker: new FakeDocumentPicker(),
  biometrics: new FakeBiometrics(),
  dataKey: new Uint8Array(32).fill(3),
});

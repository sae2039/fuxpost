/** @file wizard.test.tsx — Building blocks of the entry pages: TextField error state, ProfileFields parts and the WizardScreen frame. */
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Text } from 'react-native';
import { createAppStore } from '../../state/appStore';
import { AppProvider } from '../../state/AppContext';
import { createTestDependencies } from '../../state/testing/testAppDeps';
import { TextField } from '../components/TextField';
import { ProfileFields } from '../components/ProfileFields';
import { WizardScreen } from '../components/WizardScreen';
import { normalizeProfile } from '../../domain/profile';

const METRICS = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };

/**
 * Renders a component inside the store and safe-area providers.
 * @param ui Component.
 */
const renderIn = async (ui: React.ReactElement) => {
  const deps = await createTestDependencies();
  const store = createAppStore(deps);
  await render(<AppProvider store={store} deps={deps}><SafeAreaProvider initialMetrics={METRICS}>{ui}</SafeAreaProvider></AppProvider>);
};

describe('TextField', () => {
  it('shows_the_error_text_under_the_field_and_marks_it', async () => {
    await renderIn(<TextField label="Vorname" value="" onChangeText={() => undefined} error="Bitte ausfüllen." />);
    expect(screen.getByText('Bitte ausfüllen.')).toBeTruthy();
    expect(screen.getByLabelText('Vorname').props.accessibilityHint).toBe('Bitte ausfüllen.');
  });
  it('shows_no_error_text_without_error', async () => {
    await renderIn(<TextField label="Vorname" value="" onChangeText={() => undefined} />);
    expect(screen.queryByText('Bitte ausfüllen.')).toBeNull();
    expect(screen.getByLabelText('Vorname').props.accessibilityHint).toBeUndefined();
  });
});

describe('ProfileFields', () => {
  it('shows_only_the_chosen_parts', async () => {
    await renderIn(<ProfileFields form={normalizeProfile({})} onChange={() => undefined} parts={['firstName', 'lastName']} />);
    expect(screen.getByLabelText('Vorname')).toBeTruthy();
    expect(screen.getByLabelText('Nachname')).toBeTruthy();
    expect(screen.queryByLabelText('Postleitzahl')).toBeNull();
  });
  it('shows_the_translated_error_at_the_field', async () => {
    const errors = { firstName: 'profile.required', lastName: null, street: null, zip: 'profile.zipInvalid', place: null } as const;
    await renderIn(<ProfileFields form={normalizeProfile({})} onChange={() => undefined} errors={errors} />);
    expect(screen.getByText('Bitte ausfüllen.')).toBeTruthy();
    expect(screen.getByText('Die Postleitzahl hat 5 Ziffern.')).toBeTruthy();
  });
});

describe('WizardScreen', () => {
  const frame = (over: Partial<React.ComponentProps<typeof WizardScreen>> = {}) => (
    <WizardScreen testID="screen-w" step={2} total={6} title="Wie heißt du?" primary={{ label: 'Weiter', onPress: () => undefined }} {...over}>
      <Text>Inhalt</Text>
    </WizardScreen>
  );
  it('shows_progress_title_content_and_footer_button', async () => {
    const onPress = jest.fn();
    await renderIn(frame({ primary: { label: 'Weiter', onPress } }));
    expect(screen.getByText('Schritt 2 von 6')).toBeTruthy();
    expect(screen.getByRole('progressbar').props.accessibilityValue).toEqual({ min: 0, max: 6, now: 2 });
    expect(screen.getByText('Wie heißt du?')).toBeTruthy();
    expect(screen.getByText('Inhalt')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Weiter'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
  it('has_a_back_arrow_only_with_onBack', async () => {
    const onBack = jest.fn();
    await renderIn(frame({ onBack }));
    await fireEvent.press(screen.getByLabelText('Zurück'));
    expect(onBack).toHaveBeenCalledTimes(1);
  });
  it('has_no_back_arrow_without_onBack', async () => {
    await renderIn(frame());
    expect(screen.queryByLabelText('Zurück')).toBeNull();
  });
  it('disables_the_primary_button_and_shows_the_secondary_one', async () => {
    const later = jest.fn();
    await renderIn(frame({ primary: { label: 'Weiter', onPress: () => undefined, disabled: true }, secondary: { label: 'Später', onPress: later } }));
    expect(screen.getByLabelText('Weiter').props.accessibilityState?.disabled).toBe(true);
    await fireEvent.press(screen.getByText('Später'));
    expect(later).toHaveBeenCalledTimes(1);
  });
});

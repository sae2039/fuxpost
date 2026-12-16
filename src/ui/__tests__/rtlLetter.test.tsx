/** @file rtlLetter.test.tsx — Right-to-left interface in Persian and Arabic: mirrored icons, field alignment by content, directions of modal and processing page, and the letter text views. */
import React from 'react';
import { render, screen, fireEvent, within } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { createAppStore } from '../../state/appStore';
import { AppProvider } from '../../state/AppContext';
import { createTestDependencies } from '../../state/testing/testAppDeps';
import { Icon } from '../icons/Icon';
import { TextField } from '../components/TextField';
import { RevealTextInput } from '../components/RevealTextInput';
import { ProfileFields } from '../components/ProfileFields';
import { LanguageButton } from '../screens/LanguageButton';
import { ProcessingScreen } from '../screens/ProcessingScreen';
import { sampleProfile, makeLetter, makeSender } from '../../domain/__tests__/fixtures';
import { renderApp, seededDeps } from '../testing/renderApp';
import { translate } from '../../i18n/translate';
import '../../i18n';

const METRICS = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };

/** Renders under the store and safe-area providers, with the phone set to the given locale. */
const renderIn = async (locale: string, ui: React.ReactElement) => {
  const deps = await createTestDependencies();
  deps.locale = locale;
  const store = createAppStore(deps);
  return render(<AppProvider store={store} deps={deps}><SafeAreaProvider initialMetrics={METRICS}>{ui}</SafeAreaProvider></AppProvider>);
};

const style = (el: { props: { style?: unknown } }) => StyleSheet.flatten(el.props.style as never) as Record<string, unknown>;
const transformOf = (id: string) => (style(screen.getByTestId(id, { includeHiddenElements: true })).transform ?? []) as unknown[];

describe('mirrored icons', () => {
  it('icon_back_mirrored_in_rtl', async () => {
    await renderIn('fa-IR', <Icon name="back" color="#000" />);
    expect(transformOf('icon-back')).toEqual([{ scaleX: -1 }]);
  });
  it('chevron_mirrored', async () => {
    await renderIn('ar-EG', <Icon name="chevronRight" color="#000" />);
    expect(transformOf('icon-chevronRight')).toEqual([{ scaleX: -1 }]);
  });
  it('back_arrow_after_switch_to_german', async () => {
    await renderIn('de-DE', <><Icon name="back" color="#000" /><Icon name="chevronRight" color="#000" /></>);
    expect(transformOf('icon-back')).toEqual([]);
    expect(transformOf('icon-chevronRight')).toEqual([]);
  });
  it('other_icons_are_never_mirrored', async () => {
    await renderIn('fa-IR', <Icon name="home" color="#000" />);
    expect(transformOf('icon-home')).toEqual([]);
  });
});

describe('field alignment', () => {
  const field = (label: string) => style(screen.getByLabelText(label));
  it('field_alignment', async () => {
    await renderIn('fa-IR', (
      <>
        <TextField label="leer" value="" onChangeText={() => {}} />
        <TextField label="deutsch" value="Sehr geehrte Damen" onChangeText={() => {}} />
        <TextField label="persisch" value="سلام" onChangeText={() => {}} />
        <TextField label="mail" value="ali@example.de" onChangeText={() => {}} keyboardType="email-address" />
        <TextField label="datum" value="" onChangeText={() => {}} fixedLtr />
      </>
    ));
    expect(field('leer')).toEqual(expect.objectContaining({ writingDirection: 'rtl', textAlign: 'right' }));
    expect(field('deutsch')).toEqual(expect.objectContaining({ writingDirection: 'ltr', textAlign: 'left' }));
    expect(field('persisch')).toEqual(expect.objectContaining({ writingDirection: 'rtl', textAlign: 'right' }));
    expect(field('mail')).toEqual(expect.objectContaining({ writingDirection: 'ltr', textAlign: 'left' }));
    expect(field('datum')).toEqual(expect.objectContaining({ writingDirection: 'ltr', textAlign: 'left' }));
  });
  it('persian_name_in_german_app_is_rtl', async () => {
    const profile = { ...sampleProfile, firstName: 'علی', lastName: 'احمدی', street: 'خیابان ولیعصر', place: 'تهران', zip: '12345' };
    await renderIn('de-DE', <ProfileFields form={profile} onChange={() => {}} />);
    expect(style(screen.getByDisplayValue('علی'))).toEqual(expect.objectContaining({ writingDirection: 'rtl', textAlign: 'right' }));
    expect(style(screen.getByDisplayValue('12345'))).toEqual(expect.objectContaining({ writingDirection: 'ltr', textAlign: 'left' }));
  });
  it('reveal_text_input_same_rules', async () => {
    await renderIn('fa-IR', (
      <>
        <RevealTextInput accessibilityLabel="frei" value="" onChangeText={() => {}} />
        <RevealTextInput accessibilityLabel="betrag" value="12,50" onChangeText={() => {}} keyboardType="decimal-pad" />
        <RevealTextInput accessibilityLabel="deutsch" value="Rechnung" onChangeText={() => {}} />
      </>
    ));
    expect(field('frei')).toEqual(expect.objectContaining({ writingDirection: 'rtl', textAlign: 'right' }));
    expect(field('betrag')).toEqual(expect.objectContaining({ writingDirection: 'ltr', textAlign: 'left' }));
    expect(field('deutsch')).toEqual(expect.objectContaining({ writingDirection: 'ltr', textAlign: 'left' }));
  });
});

describe('roots carry the direction of the app language', () => {
  it('language_modal_and_processing_have_direction', async () => {
    await renderIn('fa-IR', <LanguageButton />);
    await fireEvent.press(screen.getByLabelText(/./, { exact: false }));
    expect(style(await screen.findByTestId('language-modal-root'))).toEqual(expect.objectContaining({ direction: 'rtl' }));
    await screen.unmount();

    const navigation = { replace: jest.fn(), goBack: jest.fn() } as never;
    const route = { key: 'p', name: 'Processing', params: { imagePaths: [], source: 'camera' } } as never;
    await renderIn('fa-IR', <ProcessingScreen route={route} navigation={navigation} />);
    expect(style(await screen.findByTestId('screen-processing'))).toEqual(expect.objectContaining({ direction: 'rtl' }));
    await screen.unmount();
    await renderIn('de-DE', <ProcessingScreen route={route} navigation={navigation} />);
    expect(style(await screen.findByTestId('screen-processing'))).toEqual(expect.objectContaining({ direction: 'ltr' }));
  });
});


describe('letter text views', () => {
  const GERMAN_ORIGINAL = 'Bescheid über die Festsetzung der Kraftfahrzeugsteuer. bis zum 18.11.2026 zu entrichten';
  const PERSIAN_ORIGINAL = 'صورتحساب مالیات خودرو. باید تا ۱۸ نوامبر پرداخت شود';
  const openOriginal = async (locale: string, originalText: string) => {
    const deps = await seededDeps({ letters: [makeLetter({ originalText })], senders: [makeSender()] });
    deps.locale = locale;
    await renderApp(deps);
    await fireEvent.press(await screen.findByText(makeLetter().title));
    const card = within(await screen.findByTestId('screen-letter'));
    await fireEvent.press(await card.findByTestId('explain-original'));
    return card;
  };
  it('original_text_directions', async () => {
    const card = await openOriginal('fa-IR', GERMAN_ORIGINAL);
    expect(style(card.getByTestId('explanation-text'))).toEqual(expect.objectContaining({ writingDirection: 'ltr', textAlign: 'left' }));
    await fireEvent.press(card.getByText(translate('fa', 'letter.originalLetter')));
    const sheet = within(await screen.findByTestId('sheet-original'));
    expect(style(sheet.getByTestId('original-text'))).toEqual(expect.objectContaining({ writingDirection: 'ltr', textAlign: 'left' }));
    expect(sheet.getAllByTestId('highlight').length).toBeGreaterThan(0);
    await screen.unmount();

    const persian = await openOriginal('de-DE', PERSIAN_ORIGINAL);
    expect(style(persian.getByTestId('explanation-text'))).toEqual(expect.objectContaining({ writingDirection: 'rtl', textAlign: 'right' }));
    await fireEvent.press(persian.getByText('Original-Brief'));
    const sheet2 = within(await screen.findByTestId('sheet-original'));
    expect(style(sheet2.getByTestId('original-text'))).toEqual(expect.objectContaining({ writingDirection: 'rtl', textAlign: 'right' }));
  });
});

/** @file keyboard.test.tsx — Fields stay above the on-screen keyboard: measured overlap, padding of pages and sheets, scroll to the focused field, own scrolling of long text fields. */
import React from 'react';
import { act, render, screen, fireEvent } from '@testing-library/react-native';
import { Keyboard, ScrollView, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { createAppStore } from '../../state/appStore';
import { AppProvider } from '../../state/AppContext';
import { createTestDependencies } from '../../state/testing/testAppDeps';
import { Screen, FooterBar } from '../components/Screen';
import { TextField } from '../components/TextField';
import { RevealTextInput } from '../components/RevealTextInput';
import { BottomSheet } from '../components/BottomSheet';
import { KeyboardContext, useKeyboardOverlap, type KeyboardContextValue } from '../keyboard';

const METRICS = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };

type Callback = (e: { endCoordinates: { height: number; screenY: number } }) => void;
const listeners: Record<string, Callback[]> = {};
const removed: string[] = [];

/** Keyboard.addListener spy that records the callbacks, so tests can fire keyboard events. */
const spyOnKeyboard = () => jest.spyOn(Keyboard, 'addListener').mockImplementation(((name: string, cb: Callback) => {
  (listeners[name] ??= []).push(cb);
  return { remove: () => { removed.push(name); } };
}) as never);

/** Fires a keyboard event to every registered callback (inside act). */
const fire = (name: string, height = 300, screenY = 500) => act(async () => {
  for (const cb of listeners[name] ?? []) cb({ endCoordinates: { height, screenY } });
});

/** Every native View reports the same window geometry: top 0, height 800. */
const mockGeometry = (rootHeight = 800) => {
  (View.prototype as unknown as { measureInWindow: unknown }).measureInWindow = (cb: (x: number, y: number, w: number, h: number) => void) => cb(0, 0, 390, rootHeight);
};

/** Renders under the store and safe-area providers. */
const renderIn = async (ui: React.ReactElement) => {
  const deps = await createTestDependencies();
  const store = createAppStore(deps);
  return render(<AppProvider store={store} deps={deps}><SafeAreaProvider initialMetrics={METRICS}>{ui}</SafeAreaProvider></AppProvider>);
};

beforeEach(() => {
  for (const k of Object.keys(listeners)) delete listeners[k];
  removed.length = 0;
  spyOnKeyboard();
  mockGeometry();
});
afterEach(() => { jest.restoreAllMocks(); jest.useRealTimers(); });

/** Shows the measured overlap of its own root. */
const OverlapProbe = ({ height }: { height: number }) => {
  const ref = React.useRef({ measureInWindow: (cb: (x: number, y: number, w: number, h: number) => void) => cb(0, 0, 390, height) });
  const overlap = useKeyboardOverlap(ref as unknown as Parameters<typeof useKeyboardOverlap>[0]);
  return <Text testID="overlap">{String(overlap)}</Text>;
};

describe('useKeyboardOverlap', () => {
  it('ueberdeckung_folgt_den_ereignissen', async () => {
    await render(<OverlapProbe height={800} />);
    expect(screen.getByTestId('overlap').props.children).toBe('0');
    await fire('keyboardDidShow');
    expect(screen.getByTestId('overlap').props.children).toBe('300');
    await fire('keyboardDidHide');
    expect(screen.getByTestId('overlap').props.children).toBe('0');
  });
  it('schon_verkleinertes_fenster_kein_doppeltes_polster', async () => {
    await render(<OverlapProbe height={500} />);
    await fire('keyboardDidShow');
    expect(screen.getByTestId('overlap').props.children).toBe('0');
  });
  it('listener_werden_entfernt', async () => {
    const view = await render(<OverlapProbe height={800} />);
    const registered = (Keyboard.addListener as jest.Mock).mock.calls.length;
    expect(registered).toBeGreaterThanOrEqual(2);
    await view.unmount();
    expect(removed).toHaveLength(registered);
  });
});

describe('Screen', () => {
  it('screen_polster_und_footer', async () => {
    await renderIn(
      <Screen testID="s" title="T" footer={<FooterBar><Text>Fuss</Text></FooterBar>}>
        <TextField label="Betreff" value="" onChangeText={() => undefined} />
      </Screen>,
    );
    expect(screen.getByTestId('s').props.style).toEqual(expect.objectContaining({ paddingBottom: 0 }));
    await fire('keyboardDidShow');
    expect(screen.getByTestId('s').props.style).toEqual(expect.objectContaining({ paddingBottom: 300 }));
    await fire('keyboardDidHide');
    expect(screen.getByTestId('s').props.style).toEqual(expect.objectContaining({ paddingBottom: 0 }));
  });
  it('scrollziel_aus_gescrollter_position', async () => {
    const scrollTo = jest.fn();
    (ScrollView.prototype as unknown as { scrollTo: unknown }).scrollTo = scrollTo;
    (ScrollView.prototype as unknown as { getInnerViewRef: unknown }).getInnerViewRef = () => ({});
    (View.prototype as unknown as { measureLayout: unknown }).measureLayout = (_n: unknown, cb: (x: number, y: number) => void) => cb(0, 900);
    jest.useFakeTimers();
    await renderIn(<Screen testID="s" title="T"><TextField label="Betreff" value="" onChangeText={() => undefined} /></Screen>);
    await fire('keyboardDidShow');
    await fireEvent(screen.getByLabelText('Betreff'), 'focus');
    await act(async () => { jest.advanceTimersByTime(150); });
    expect(scrollTo).toHaveBeenCalledWith(expect.objectContaining({ y: 892 }));
  });
  it('veralteter_scroll_wird_verworfen', async () => {
    const scrollTo = jest.fn();
    (ScrollView.prototype as unknown as { scrollTo: unknown }).scrollTo = scrollTo;
    jest.useFakeTimers();
    await renderIn(<Screen testID="s" title="T"><TextField label="Betreff" value="" onChangeText={() => undefined} /></Screen>);
    await fire('keyboardDidShow');
    await fireEvent(screen.getByLabelText('Betreff'), 'focus');
    await fire('keyboardDidHide');
    await act(async () => { jest.advanceTimersByTime(300); });
    expect(scrollTo).not.toHaveBeenCalled();
  });
  it('langer_brief_scrollt_selbst', async () => {
    await renderIn(<Screen testID="s" title="T"><TextField label="Brieftext" value="x" multiline onChangeText={() => undefined} /></Screen>);
    await fireEvent(screen.getByTestId('screen-body'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 400 } } });
    expect(screen.getByLabelText('Brieftext').props.style).not.toEqual(expect.arrayContaining([expect.objectContaining({ maxHeight: expect.anything() })]));
    await fire('keyboardDidShow');
    await fireEvent(screen.getByLabelText('Brieftext'), 'focus');
    const style = [screen.getByLabelText('Brieftext').props.style].flat(3).filter(Boolean) as { maxHeight?: number }[];
    expect(style.some((s) => s.maxHeight === 376)).toBe(true);
    expect(screen.getByLabelText('Brieftext').props.scrollEnabled).toBe(true);
  });
});

describe('Feldfokus', () => {
  /** Context with a scroll mock and a fixed overlap. */
  const withContext = (value: KeyboardContextValue, ui: React.ReactElement) => <KeyboardContext.Provider value={value}>{ui}</KeyboardContext.Provider>;
  it('fokus_scrollt_in_den_blick_und_feldwechsel', async () => {
    jest.useFakeTimers();
    const scrollToField = jest.fn();
    await renderIn(withContext({ overlap: 300, viewportHeight: 400, scrollToField }, (
      <View><TextField label="A" value="" onChangeText={() => undefined} /><TextField label="B" value="" onChangeText={() => undefined} /></View>
    )));
    await fireEvent(screen.getByLabelText('A'), 'focus');
    await act(async () => { jest.advanceTimersByTime(150); });
    expect(scrollToField).toHaveBeenCalledTimes(1);
    await fireEvent(screen.getByLabelText('A'), 'blur');
    await fireEvent(screen.getByLabelText('B'), 'focus');
    await act(async () => { jest.advanceTimersByTime(150); });
    expect(scrollToField).toHaveBeenCalledTimes(2);
  });
  it('blur_vor_ablauf_kein_aufruf', async () => {
    jest.useFakeTimers();
    const scrollToField = jest.fn();
    await renderIn(withContext({ overlap: 300, viewportHeight: 400, scrollToField }, <TextField label="A" value="" onChangeText={() => undefined} />));
    await fireEvent(screen.getByLabelText('A'), 'focus');
    await fireEvent(screen.getByLabelText('A'), 'blur');
    await act(async () => { jest.advanceTimersByTime(300); });
    expect(scrollToField).not.toHaveBeenCalled();
  });
  it('direktes_eingabefeld_hat_fokusverhalten', async () => {
    jest.useFakeTimers();
    const scrollToField = jest.fn();
    await renderIn(withContext({ overlap: 300, viewportHeight: 400, scrollToField }, <RevealTextInput accessibilityLabel="Suche" value="" onChangeText={() => undefined} />));
    await fireEvent(screen.getByLabelText('Suche'), 'focus');
    await act(async () => { jest.advanceTimersByTime(150); });
    expect(scrollToField).toHaveBeenCalledTimes(1);
  });
});

describe('BottomSheet', () => {
  it('sheet_hebt_sich', async () => {
    await renderIn(<BottomSheet title="Dialog" onClose={() => undefined} testID="sheet"><Text>Inhalt</Text></BottomSheet>);
    expect(screen.getByTestId('sheet').props.style).not.toEqual(expect.arrayContaining([expect.objectContaining({ marginBottom: 300 })]));
    await fire('keyboardDidShow');
    expect([screen.getByTestId('sheet').props.style].flat(3)).toEqual(expect.arrayContaining([expect.objectContaining({ marginBottom: 300 })]));
    await fire('keyboardDidHide');
    expect([screen.getByTestId('sheet').props.style].flat(3)).toEqual(expect.arrayContaining([expect.objectContaining({ marginBottom: 0 })]));
  });
});

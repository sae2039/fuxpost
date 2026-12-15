/** @file keyboard.ts — Keeps fields above the on-screen keyboard: measures how much of a window it covers, and scrolls the focused field into view. */
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ElementRef, type RefObject } from 'react';
import { Keyboard, Platform, type KeyboardEvent, type LayoutChangeEvent, type ScrollView, type TextInput, type View } from 'react-native';

type ViewInstance = ElementRef<typeof View>;
type ScrollInstance = ElementRef<typeof ScrollView>;
/** A field the page can scroll into view (a View wrapper or a TextInput). */
export type FieldInstance = ViewInstance | ElementRef<typeof TextInput>;

/** What a page or sheet tells its fields about the keyboard. */
export type KeyboardContextValue = {
  /** How far the keyboard covers the bottom of this page (dp, 0 when closed or when the system already resized the window). */
  overlap: number;
  /** Height of the visible scroll area above the keyboard. */
  viewportHeight: number;
  /** Scrolls the field into view; a newer call, or the keyboard closing, drops an older one. */
  scrollToField(target: FieldInstance | null): void;
};

export const KeyboardContext = createContext<KeyboardContextValue | null>(null);

/** Distance kept between the top of the visible area and the field. */
const TOP_MARGIN = 8;
/** Wait for the keyboard layout before scrolling (ms). */
const SCROLL_DELAY = 100;
/** Room kept around a long text field inside the visible area. */
const FIELD_MARGIN = 24;

/**
 * Measures how much of the window of `rootRef` the keyboard covers (not the keyboard's full height: a window the system already shrank needs no extra room).
 * @param rootRef Root view of the page or sheet.
 */
export const useKeyboardOverlap = (rootRef: RefObject<ViewInstance | null>): number => {
  const [overlap, setOverlap] = useState(0);
  useEffect(() => {
    const cover = (e: KeyboardEvent) => {
      rootRef.current?.measureInWindow((_x, y, _w, h) => setOverlap(Math.max(0, y + h - e.endCoordinates.screenY)));
    };
    const subscriptions = [Keyboard.addListener('keyboardDidShow', cover), Keyboard.addListener('keyboardDidHide', () => setOverlap(0))];
    if (Platform.OS === 'ios') subscriptions.push(Keyboard.addListener('keyboardWillChangeFrame', cover));
    return () => subscriptions.forEach((s) => s.remove());
  }, [rootRef]);
  return overlap;
};

/**
 * Keyboard state of a page or sheet with a scroll area: refs, overlap and the context value for its fields.
 * @returns Refs for the root view and the scroll view, the overlap, the layout handler of the scroll view and the context value.
 */
export const useKeyboardLayout = () => {
  const rootRef = useRef<ViewInstance>(null);
  const scrollRef = useRef<ScrollInstance>(null);
  const overlap = useKeyboardOverlap(rootRef);
  const [viewportHeight, setViewportHeight] = useState(0);
  const latest = useRef(0);

  useEffect(() => { if (overlap === 0) latest.current += 1; }, [overlap]);

  const scrollToField = useCallback((target: FieldInstance | null) => {
    const content = scrollRef.current?.getInnerViewRef();
    if (!target || !content) return;
    latest.current += 1;
    const token = latest.current;
    target.measureLayout(content as never, (_x, y) => {
      if (token === latest.current) scrollRef.current?.scrollTo({ y: Math.max(0, y - TOP_MARGIN), animated: true });
    }, () => undefined);
  }, []);

  const onScrollLayout = useCallback((e: LayoutChangeEvent) => setViewportHeight(e.nativeEvent.layout.height), []);
  return { rootRef, scrollRef, overlap, onScrollLayout, context: { overlap, viewportHeight, scrollToField } satisfies KeyboardContextValue };
};

/**
 * Focus behaviour of one field: after focus, and once the keyboard covers the page, the field is scrolled into view; a long text field gets a height limit so it scrolls its own text.
 * @returns A ref for the field's wrapper, focus and blur handlers, and the height limit (undefined when none applies).
 */
export const useRevealOnFocus = <T extends FieldInstance>() => {
  const ctx = useContext(KeyboardContext);
  const ref = useRef<T | null>(null);
  const [focused, setFocused] = useState(false);
  const scrollToField = ctx?.scrollToField;
  const covered = (ctx?.overlap ?? 0) > 0;
  const active = focused && covered;
  useEffect(() => {
    if (!active || !scrollToField) return undefined;
    const timer = setTimeout(() => scrollToField(ref.current), SCROLL_DELAY);
    return () => clearTimeout(timer);
  }, [active, scrollToField]);
  const viewport = ctx?.viewportHeight ?? 0;
  const maxHeight = active && viewport > 0 ? Math.max(0, viewport - FIELD_MARGIN) : undefined;
  return { ref, onFocus: () => setFocused(true), onBlur: () => setFocused(false), maxHeight };
};

/** @file EditFactsSheet.tsx — Correct deadline, amount, amount kind and payment way with the original quote in view; saving marks them checked (spec H2, H6, K2). */
import React, { useState } from 'react';
import { Text, View, StyleSheet } from 'react-native';
import { RevealTextInput } from '../components/RevealTextInput';
import { useApp } from '../../state/AppContext';
import type { AmountKind, Letter, PaymentMethod } from '../../domain/types';
import { calcDueDate } from '../../domain/dueDate';
import { formatGerman, parseGermanDate } from '../../domain/dates';
import { parseGermanAmount } from '../../domain/amount';
import { editFacts } from '../../services/letterActions';
import { BottomSheet } from '../components/BottomSheet';
import { Button } from '../components/Button';
import { Chip } from '../components/Chip';
import { useTheme } from '../theme/useTheme';
import { TYPE } from '../theme/tokens';
import { AMOUNT_KIND_LABEL, PAYMENT_METHOD_LABEL, useLetter } from '../hooks';

const KINDS: AmountKind[] = ['to_pay', 'refund', 'installment_info', 'threatened'];
const METHODS: PaymentMethod[] = ['transfer', 'direct_debit', 'already_paid'];

/**
 * Formats an amount for the input ("187,00").
 * @param n Amount or null.
 */
const amountInput = (n: number | null): string => (n === null ? '' : n.toFixed(2).replace('.', ','));

/**
 * Deadline of the letter as TT.MM.JJJJ, empty when there is none.
 * @param letter Letter or undefined.
 */
const initialDue = (letter: Letter | undefined): string => {
  const d = letter ? calcDueDate(letter) : null;
  return d ? formatGerman(d) : '';
};

/**
 * Preselected amount kind ("Zu zahlen" when the analysis found none).
 * @param letter Letter or undefined.
 */
const initialKind = (letter: Letter | undefined): AmountKind =>
  !letter || letter.amountKind === 'none' ? 'to_pay' : letter.amountKind;

/**
 * Preselected payment way ("Überweisung" when the analysis found none).
 * @param letter Letter or undefined.
 */
const initialMethod = (letter: Letter | undefined): PaymentMethod =>
  !letter || letter.paymentMethod === 'none' ? 'transfer' : letter.paymentMethod;

type FactsInput = { due: string; amount: string; kind: AmountKind; method: PaymentMethod };

/**
 * Turns the typed inputs into the facts to store, or a user-facing error.
 * @param input Raw field values and chip choices.
 */
const toFacts = ({ due, amount, kind, method }: FactsInput): { error: string } | { facts: Parameters<typeof editFacts>[2] } => {
  const dueIso = optional(due, parseGermanDate);
  if (dueIso === undefined) return { error: 'Bitte ein gültiges Datum eingeben (TT.MM.JJJJ).' };
  const value = optional(amount, parseGermanAmount);
  if (value === undefined) return { error: 'Bitte einen gültigen Betrag eingeben, z. B. 187,00.' };
  if (value === null) return { facts: { dueDate: dueIso, amountValue: null, amountKind: 'none', paymentMethod: 'none' } };
  const paysSomething = kind === 'to_pay' || kind === 'threatened';
  return { facts: { dueDate: dueIso, amountValue: value, amountKind: kind, paymentMethod: paysSomething ? method : 'none' } };
};

/**
 * Parses an optional field: empty gives null, unparsable gives undefined.
 * @param raw Typed text. @param parse Parser returning null for invalid input.
 */
function optional<T>(raw: string, parse: (s: string) => T | null): T | null | undefined {
  if (!raw.trim()) return null;
  return parse(raw) ?? undefined;
}

/**
 * Original quote from the letter, if the analysis found one.
 * @param props Quote text.
 */
const Quote = ({ text }: { text: string | null }) => {
  const c = useTheme();
  return text ? <Text style={[styles.quote, { color: c.text }]}>{`„${text}“`}</Text> : null;
};

/**
 * Edit sheet for deadline and amount.
 * @param props Letter id.
 */
export const EditFactsSheet = ({ letterId }: { letterId: string }) => {
  const c = useTheme();
  const letter = useLetter(letterId);
  const run = useApp((s) => s.run);
  const close = useApp((s) => s.closeSheet);
  const [due, setDue] = useState(() => initialDue(letter));
  const [amount, setAmount] = useState(amountInput(letter?.amountValue ?? null));
  const [kind, setKind] = useState<AmountKind>(() => initialKind(letter));
  const [method, setMethod] = useState<PaymentMethod>(() => initialMethod(letter));
  const [error, setError] = useState<string | null>(null);
  if (!letter) return null;

  /** Validates the inputs and stores them. */
  const save = async () => {
    const result = toFacts({ due, amount, kind, method });
    if ('error' in result) { setError(result.error); return; }
    close();
    await run((d) => editFacts(d, letterId, result.facts), 'Gespeichert und als geprüft markiert');
  };

  const inputStyle = [styles.input, { color: c.text, borderColor: c.border, backgroundColor: c.card }];
  return (
    <BottomSheet title="Frist und Betrag prüfen" fuxi="deadline" onClose={close} testID="sheet-edit-facts">
      <Text style={[styles.label, { color: c.muted }]}>Frist</Text>
      <Quote text={letter.dueSource} />
      <RevealTextInput value={due} onChangeText={setDue} placeholder="TT.MM.JJJJ" placeholderTextColor={c.muted} accessibilityLabel="Fristdatum" keyboardType="numbers-and-punctuation" style={inputStyle} />
      <View style={styles.chips}><Chip label="Keine Frist" selected={!due.trim()} onPress={() => setDue('')} /></View>

      <Text style={[styles.label, { color: c.muted }]}>Betrag in € (leer = kein Betrag)</Text>
      <Quote text={letter.amountSource} />
      <RevealTextInput value={amount} onChangeText={setAmount} placeholder="0,00" placeholderTextColor={c.muted} accessibilityLabel="Betrag" keyboardType="decimal-pad" style={inputStyle} />
      <Text style={[styles.label, { color: c.muted }]}>Was bedeutet der Betrag?</Text>
      <View style={styles.chips}>
        {KINDS.map((k) => <Chip key={k} label={AMOUNT_KIND_LABEL[k]} selected={kind === k} onPress={() => setKind(k)} />)}
      </View>
      <Text style={[styles.label, { color: c.muted }]}>Wie wird bezahlt?</Text>
      <View style={styles.chips}>
        {METHODS.map((m) => <Chip key={m} label={PAYMENT_METHOD_LABEL[m]} selected={method === m} onPress={() => setMethod(m)} />)}
      </View>

      {error ? <Text accessibilityLiveRegion="assertive" style={[styles.error, { color: c.traffic.red.fg }]}>{error}</Text> : null}
      <Button label="Speichern" onPress={() => void save()} />
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  label: { fontSize: TYPE.small, fontWeight: '700' },
  quote: { fontSize: TYPE.small, fontStyle: 'italic' },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, minHeight: 48, fontSize: TYPE.body },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  error: { fontSize: TYPE.small, fontWeight: '700' },
});

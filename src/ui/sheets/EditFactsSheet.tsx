/** @file EditFactsSheet.tsx — Correct deadline, amount, amount kind and payment way with the original quote in view; saving marks them checked (spec H2, H6, K2). */
import React, { useState } from 'react';
import { Text, TextInput, View, StyleSheet } from 'react-native';
import { useApp } from '../../state/AppContext';
import type { AmountKind, PaymentMethod } from '../../domain/types';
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
 * Edit sheet for deadline and amount.
 * @param props Letter id.
 */
export const EditFactsSheet = ({ letterId }: { letterId: string }) => {
  const c = useTheme();
  const letter = useLetter(letterId);
  const run = useApp((s) => s.run);
  const close = useApp((s) => s.closeSheet);
  const initialDue = letter ? calcDueDate(letter) : null;
  const [due, setDue] = useState(initialDue ? formatGerman(initialDue) : '');
  const [amount, setAmount] = useState(amountInput(letter?.amountValue ?? null));
  const [kind, setKind] = useState<AmountKind>(letter?.amountKind === 'none' ? 'to_pay' : letter?.amountKind ?? 'to_pay');
  const [method, setMethod] = useState<PaymentMethod>(letter?.paymentMethod === 'none' ? 'transfer' : letter?.paymentMethod ?? 'transfer');
  const [error, setError] = useState<string | null>(null);
  if (!letter) return null;

  /** Validates the inputs and stores them. */
  const save = async () => {
    const dueIso = due.trim() ? parseGermanDate(due) : null;
    if (due.trim() && !dueIso) { setError('Bitte ein gültiges Datum eingeben (TT.MM.JJJJ).'); return; }
    const value = amount.trim() ? parseGermanAmount(amount) : null;
    if (amount.trim() && value === null) { setError('Bitte einen gültigen Betrag eingeben, z. B. 187,00.'); return; }
    const paysSomething = kind === 'to_pay' || kind === 'threatened';
    close();
    await run(
      (d) => editFacts(d, letterId, { dueDate: dueIso, amountValue: value, amountKind: value === null ? 'none' : kind, paymentMethod: paysSomething ? method : 'none' }),
      'Gespeichert und als geprüft markiert',
    );
  };

  const inputStyle = [styles.input, { color: c.text, borderColor: c.border, backgroundColor: c.card }];
  return (
    <BottomSheet title="Frist und Betrag prüfen" onClose={close} testID="sheet-edit-facts">
      <Text style={[styles.label, { color: c.muted }]}>Frist</Text>
      {letter.dueSource ? <Text style={[styles.quote, { color: c.text }]}>{`„${letter.dueSource}“`}</Text> : null}
      <TextInput value={due} onChangeText={setDue} placeholder="TT.MM.JJJJ" placeholderTextColor={c.muted} accessibilityLabel="Fristdatum" keyboardType="numbers-and-punctuation" style={inputStyle} />
      <View style={styles.chips}><Chip label="Keine Frist" selected={!due.trim()} onPress={() => setDue('')} /></View>

      <Text style={[styles.label, { color: c.muted }]}>Betrag in € (leer = kein Betrag)</Text>
      {letter.amountSource ? <Text style={[styles.quote, { color: c.text }]}>{`„${letter.amountSource}“`}</Text> : null}
      <TextInput value={amount} onChangeText={setAmount} placeholder="0,00" placeholderTextColor={c.muted} accessibilityLabel="Betrag" keyboardType="decimal-pad" style={inputStyle} />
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

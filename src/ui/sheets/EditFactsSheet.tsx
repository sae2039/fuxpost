/** @file EditFactsSheet.tsx — Correct deadline and amount with the original quote in view; saving marks them checked (spec H2, K2). */
import React, { useState } from 'react';
import { Text, TextInput, StyleSheet } from 'react-native';
import { useApp } from '../../state/AppContext';
import { calcDueDate } from '../../domain/dueDate';
import { formatGerman, parseGermanDate } from '../../domain/dates';
import { parseGermanAmount } from '../../domain/amount';
import { editFacts } from '../../services/letterActions';
import { BottomSheet } from '../components/BottomSheet';
import { Button } from '../components/Button';
import { useTheme } from '../theme/useTheme';
import { TYPE } from '../theme/tokens';
import { useLetter } from '../hooks';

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
  const [error, setError] = useState<string | null>(null);
  if (!letter) return null;

  /** Validates the inputs and stores them. */
  const save = async () => {
    const dueIso = due.trim() ? parseGermanDate(due) : null;
    if (due.trim() && !dueIso) { setError('Bitte ein gültiges Datum eingeben (TT.MM.JJJJ).'); return; }
    const value = amount.trim() ? parseGermanAmount(amount) : null;
    if (amount.trim() && value === null) { setError('Bitte einen gültigen Betrag eingeben, z. B. 187,00.'); return; }
    const kind = value === null ? 'none' : letter.amountKind === 'none' ? 'to_pay' : letter.amountKind;
    const method = kind === 'to_pay' && letter.paymentMethod === 'none' ? 'transfer' : letter.paymentMethod;
    close();
    await run((d) => editFacts(d, letterId, { dueDate: dueIso, amountValue: value, amountKind: kind, paymentMethod: method }), 'Gespeichert und als geprüft markiert');
  };

  const inputStyle = [styles.input, { color: c.text, borderColor: c.border, backgroundColor: c.card }];
  return (
    <BottomSheet title="Frist und Betrag prüfen" onClose={close} testID="sheet-edit-facts">
      <Text style={[styles.label, { color: c.muted }]}>Frist (leer = keine Frist)</Text>
      {letter.dueSource ? <Text style={[styles.quote, { color: c.text }]}>{`„${letter.dueSource}“`}</Text> : null}
      <TextInput value={due} onChangeText={setDue} placeholder="TT.MM.JJJJ" placeholderTextColor={c.muted} accessibilityLabel="Fristdatum" keyboardType="numbers-and-punctuation" style={inputStyle} />
      <Text style={[styles.label, { color: c.muted }]}>Betrag in € (leer = kein Betrag)</Text>
      {letter.amountSource ? <Text style={[styles.quote, { color: c.text }]}>{`„${letter.amountSource}“`}</Text> : null}
      <TextInput value={amount} onChangeText={setAmount} placeholder="0,00" placeholderTextColor={c.muted} accessibilityLabel="Betrag" keyboardType="decimal-pad" style={inputStyle} />
      {error ? <Text accessibilityLiveRegion="assertive" style={[styles.error, { color: c.traffic.red.fg }]}>{error}</Text> : null}
      <Button label="Speichern" onPress={() => void save()} />
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  label: { fontSize: TYPE.small, fontWeight: '700' },
  quote: { fontSize: TYPE.small, fontStyle: 'italic' },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, minHeight: 48, fontSize: TYPE.body },
  error: { fontSize: TYPE.small, fontWeight: '700' },
});

/** @file AmountSection.tsx — Amount part of the letter card: value, kind badge, quote, check badge and the transfer data (spec H2, H6, A5). */
import React from 'react';
import { Text, View } from 'react-native';
import { Fuxi } from '../../icons/Fuxi';
import type { Letter } from '../../../domain/types';
import { formatEuro, paymentGuard } from '../../../domain/amount';
import { Badge } from '../../components/Badge';
import { Icon } from '../../icons/Icon';
import { useTheme } from '../../theme/useTheme';
import { AMOUNT_KIND_LABEL_KEY } from '../../hooks';
import { useT } from '../../i18n';
import { CheckBadge } from './CheckBadge';
import { letterStyles as styles } from './letterStyles';

/**
 * Badge for amounts that are not simply "to pay" (refund, instalment info, threatened).
 * @param props Letter.
 */
const AmountKindBadge = ({ letter }: { letter: Letter }) => {
  const t = useT();
  if (letter.amountKind === 'none' || letter.amountKind === 'to_pay') return null;
  return <Badge text={t(AMOUNT_KIND_LABEL_KEY[letter.amountKind])} tone={letter.amountKind === 'refund' ? 'ok' : 'info'} />;
};

/**
 * Transfer data (IBAN, reference) shown only when the user has to pay by transfer.
 * @param props Letter.
 */
const TransferData = ({ letter }: { letter: Letter }) => {
  const c = useTheme();
  const t = useT();
  if (paymentGuard(letter) !== 'pay') return null;
  return (
    <View style={[styles.pay, { backgroundColor: c.bg }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Text style={[styles.small, { flex: 1, color: c.muted }]}>{t('letter.transfer')}</Text><Fuxi mood="giro" size={48} /></View>
      {letter.iban ? <Text selectable style={[styles.body, { color: c.text }]}>{`IBAN: ${letter.iban}`}</Text> : null}
      {letter.paymentReference ? <Text selectable style={[styles.body, { color: c.text }]}>{t('amount.paymentRef', { ref: letter.paymentReference })}</Text> : null}
    </View>
  );
};

/**
 * Amount block of the facts card.
 * @param props Letter.
 */
export const AmountSection = ({ letter }: { letter: Letter }) => {
  const c = useTheme();
  const t = useT();
  const hasAmount = letter.amountValue !== null;
  return (
    <>
      <View style={styles.factRow}>
        <Icon name="creditCard" color={c.accentText} />
        <View style={styles.factTexts}>
          <Text style={[styles.label, { color: c.muted }]}>{t('letter.amount')}</Text>
          <Text style={[styles.factValue, { color: c.text }]}>{hasAmount ? formatEuro(letter.amountValue as number) : t('letter.noAmount')}</Text>
          <AmountKindBadge letter={letter} />
          {letter.amountSource ? <Text style={[styles.quote, { color: c.muted }]}>{t('letter.inLetter', { quote: letter.amountSource })}</Text> : null}
        </View>
        {hasAmount ? <CheckBadge verified={letter.verified} confidence={letter.confidenceAmount} /> : null}
      </View>
      <TransferData letter={letter} />
    </>
  );
};

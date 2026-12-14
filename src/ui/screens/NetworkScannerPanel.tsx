/** @file NetworkScannerPanel.tsx — Scanner in the Wi-Fi (eSCL, e.g. HP DeskJet 2630): finds scanners, or takes an IP address by hand, and scans one page. */
import React, { useEffect, useState } from 'react';
import { ActivityIndicator } from 'react-native';
import { useDeps } from '../../state/AppContext';
import type { FoundScanner } from '../../platform/ports';
import { Screen, Card, SectionTitle, SmallText, ErrorText } from '../components/Screen';
import { Button } from '../components/Button';
import { TextField } from '../components/TextField';
import { ListRow } from '../components/ListRow';
import { useTheme } from '../theme/useTheme';
import { useErrorText, useT } from '../i18n';

/**
 * Wi-Fi scanner page inside the scan flow.
 * @param props onPage gets the scanned page; onClose goes back to the camera.
 */
export const NetworkScannerPanel = ({ onPage, onClose }: { onPage: (path: string) => void; onClose: () => void }) => {
  const c = useTheme();
  const t = useT();
  const errorText = useErrorText();
  const { networkScanner } = useDeps();
  const [found, setFound] = useState<FoundScanner[] | null>(null);
  const [ip, setIp] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /** Looks for scanners in the local network. */
  const search = async () => {
    setFound(null);
    try {
      setFound(await networkScanner.discover());
    } catch {
      setFound([]);
    }
  };
  useEffect(() => { void search(); }, []);

  /**
   * Scans one page on a host.
   * @param host IP address or host name.
   */
  const scan = async (host: string) => {
    setBusy(true);
    setError(null);
    try {
      const path = await networkScanner.scan(host.trim());
      setBusy(false);
      onPage(path);
    } catch (e) {
      setBusy(false);
      setError(errorText(e));
    }
  };

  return (
    <Screen testID="screen-network-scanner" title={t('network.title')} onBack={onClose} fuxi="scan">
      <SmallText>{t('network.hint')}</SmallText>
      {busy ? <Card><ActivityIndicator color={c.accent} /><SmallText>{t('network.scanning')}</SmallText></Card> : null}
      {error ? <ErrorText>{error}</ErrorText> : null}
      <SectionTitle>{t('network.found')}</SectionTitle>
      {found === null ? <SmallText>{t('network.searching')}</SmallText> : null}
      {found?.length === 0 ? <SmallText>{t('network.none')}</SmallText> : null}
      {found?.map((s) => <ListRow key={s.host} icon="printer" title={s.name} subtitle={s.host} onPress={busy ? undefined : () => void scan(s.host)} />)}
      <Button label={t('network.again')} variant="ghost" icon="search" disabled={busy || found === null} onPress={() => void search()} />
      <Card>
        <TextField label={t('network.ip')} value={ip} onChangeText={setIp} keyboardType="numbers-and-punctuation" autoCapitalize="none" autoCorrect={false} placeholder="192.168.178.50" />
        <Button label={t('network.scan')} icon="scan" disabled={busy || !ip.trim()} onPress={() => void scan(ip)} />
      </Card>
    </Screen>
  );
};

/** @file scan.test.tsx — Scan screen in the app's look: several pages with the camera, edit the page list, network scanner, auto crop. */
import { screen, fireEvent, waitFor, within } from '@testing-library/react-native';
import { renderApp, seededDeps } from '../testing/renderApp';
import { validAnalysis } from '../../domain/__tests__/fixtures';
import { UserError } from '../../domain/userError';

/** Opens the scan screen through the scan button and "Kamera". */
const openScan = async () => {
  const deps = await seededDeps();
  deps.ai.response = validAnalysis();
  await renderApp(deps);
  await fireEvent.press(await screen.findByLabelText('Scannen'));
  await fireEvent.press(within(await screen.findByTestId('sheet-import')).getByText('Kamera'));
  await screen.findByTestId('camera-view');
  return deps;
};

const scan = () => within(screen.getByTestId('screen-scan'));

describe('scan screen', () => {
  it('collects several camera pages in the app look', async () => {
    const deps = await openScan();
    expect(screen.getByTestId('screen-scan').props.style).toEqual(expect.objectContaining({ backgroundColor: '#FFF7EF' }));
    await fireEvent.press(scan().getByLabelText('Seite aufnehmen'));
    await fireEvent.press(scan().getByLabelText('Seite aufnehmen'));
    await waitFor(() => expect(scan().getAllByTestId('scan-page')).toHaveLength(2));
    expect(scan().getByText('Fertig (2 Seiten)')).toBeTruthy();
    await fireEvent.press(scan().getByLabelText('Seite 1 löschen'));
    expect(scan().getAllByTestId('scan-page')).toHaveLength(1);
    expect(scan().getByText('Fertig (1 Seite)')).toBeTruthy();
    await fireEvent.press(scan().getByText('Fertig (1 Seite)'));
    await screen.findByTestId('screen-letter');
    expect(deps.files.persisted).toEqual(['file://cam-2.jpg']);
  });
  it('sizes the viewfinder to A4 portrait', async () => {
    await openScan();
    const layout = (width: number, height: number) =>
      fireEvent(scan().getByTestId('scan-finder-area'), 'layout', { nativeEvent: { layout: { width, height } } });
    const size = () => {
      const s = (scan().getByTestId('scan-finder').props.style as unknown[]).flat(2).reduce<Record<string, number>>((a, x) => ({ ...a, ...(x as object) }), {});
      return { width: s.width, height: s.height };
    };
    await layout(360, 700);
    expect(size().width).toBeCloseTo(360, 0);
    expect(size().height).toBeCloseTo(360 * 297 / 210, 0);
    await layout(200, 300);
    expect(size().width).toBeCloseTo(200, 0);
    expect(size().height).toBeCloseTo(200 * 297 / 210, 0);
    await layout(300, 200);
    expect(size().height).toBeCloseTo(200, 0);
    expect(size().width).toBeCloseTo(200 * 210 / 297, 0);
  });
  it('draws the dashed guide with the same A4 ratio as the viewfinder', async () => {
    await openScan();
    const flat = (id: string) => (scan().getByTestId(id).props.style as unknown[]).flat(2).reduce<Record<string, unknown>>((a, x) => ({ ...a, ...(x as object) }), {});
    const g = flat('scan-guide');
    expect(g.top).toBe(g.bottom);
    expect(g.left).toBe(g.right);
    expect(g.top).toBe('5%');
    expect(g.left).toBe('5%');
  });
  it('keeps the page strip at its own height and wide enough for three buttons', async () => {
    await openScan();
    await fireEvent.press(scan().getByLabelText('Seite aufnehmen'));
    await waitFor(() => expect(scan().getAllByTestId('scan-page')).toHaveLength(1));
    const flat = (el: { props: Record<string, any> }) => ([el.props.style].flat(3) as unknown[]).reduce<Record<string, unknown>>((a, x) => ({ ...a, ...((x as object) ?? {}) }), {});
    const strip = flat(scan().getByTestId('scan-strip'));
    expect(strip.flexGrow).toBe(0);
    expect(strip.flexShrink).toBe(0);
    // three 28 dp buttons, two 4 dp gaps and 2 x 6 dp padding must fit into the page card
    expect(flat(scan().getByTestId('scan-page')).width as number).toBeGreaterThanOrEqual(3 * 28 + 2 * 4 + 2 * 6 + 2);
  });
  it('moves a page to the front', async () => {
    const deps = await openScan();
    await fireEvent.press(scan().getByLabelText('Seite aufnehmen'));
    await fireEvent.press(scan().getByLabelText('Seite aufnehmen'));
    await waitFor(() => expect(scan().getAllByTestId('scan-page')).toHaveLength(2));
    await fireEvent.press(scan().getByLabelText('Seite 2 nach vorn'));
    await fireEvent.press(scan().getByText('Fertig (2 Seiten)'));
    await screen.findByTestId('screen-letter');
    expect(deps.files.persisted).toEqual(['file://cam-2.jpg', 'file://cam-1.jpg']);
  });
  it('adds pages from the automatic document scanner', async () => {
    await openScan();
    await fireEvent.press(scan().getByText('Automatisch zuschneiden'));
    await waitFor(() => expect(scan().getAllByTestId('scan-page')).toHaveLength(2));
  });
  it('scans from a scanner found in the Wi-Fi', async () => {
    const deps = await openScan();
    await fireEvent.press(scan().getByText('Netzwerk-Scanner'));
    const net = within(await screen.findByTestId('screen-network-scanner'));
    await fireEvent.press(await net.findByText('HP DeskJet 2600 series'));
    await waitFor(() => expect(scan().getAllByTestId('scan-page')).toHaveLength(1));
    expect(deps.networkScanner.scanned).toEqual(['192.168.1.50']);
  });
  it('scans from a scanner entered by IP address', async () => {
    const deps = await openScan();
    deps.networkScanner.found = [];
    await fireEvent.press(scan().getByText('Netzwerk-Scanner'));
    const net = within(await screen.findByTestId('screen-network-scanner'));
    await fireEvent.changeText(net.getByLabelText('IP-Adresse des Scanners'), '10.0.0.9');
    await fireEvent.press(net.getByText('Scannen'));
    await waitFor(() => expect(scan().getAllByTestId('scan-page')).toHaveLength(1));
    expect(deps.networkScanner.scanned).toEqual(['10.0.0.9']);
  });
  it('shows why the network scanner failed', async () => {
    const deps = await openScan();
    deps.networkScanner.error = new UserError('scanner.unreachable', { host: '192.168.1.50' });
    await fireEvent.press(scan().getByText('Netzwerk-Scanner'));
    const net = within(await screen.findByTestId('screen-network-scanner'));
    await fireEvent.press(await net.findByText('HP DeskJet 2600 series'));
    expect(await net.findByText('Der Scanner 192.168.1.50 antwortet nicht. Ist er eingeschaltet und im selben WLAN?')).toBeTruthy();
  });
  it('asks for camera access when it is missing', async () => {
    const deps = await seededDeps();
    deps.camera.granted = false;
    await renderApp(deps);
    await fireEvent.press(await screen.findByLabelText('Scannen'));
    await fireEvent.press(within(await screen.findByTestId('sheet-import')).getByText('Kamera'));
    expect(await screen.findByText('Fuxpost braucht die Kamera, um Briefe zu fotografieren.')).toBeTruthy();
    expect(screen.queryByTestId('camera-view')).toBeNull();
  });
});

/** @file homeAndNavigation.test.tsx — Start screen (S3), tab bar (S7) and notification centre (S9). */
import { screen, fireEvent, within } from '@testing-library/react-native';
import { renderApp, seededDeps } from '../testing/renderApp';
import { makeLetter, makeSender } from '../../domain/__tests__/fixtures';

const letters = [
  makeLetter({ id: 'yellow', title: 'Stromabrechnung', dueDate: '2026-12-10' }),
  makeLetter({ id: 'red', title: 'Kfz-Steuer 2027', dueDate: '2026-11-18' }),
  makeLetter({ id: 'info', title: 'Info Versicherung', actionRequired: false, dueDate: null }),
];

describe('S3 start screen', () => {
  it('shows open letters sorted red before yellow', async () => {
    await renderApp(await seededDeps({ letters, senders: [makeSender()] }));
    expect(await screen.findByText('3 Briefe offen')).toBeTruthy();
    const titles = screen.getAllByTestId('todo-title').map((t) => t.props.children);
    expect(titles).toEqual(['Kfz-Steuer 2027', 'Stromabrechnung', 'Info Versicherung']);
  });
  it('opens the most urgent letter with "Jetzt erledigen"', async () => {
    await renderApp(await seededDeps({ letters, senders: [makeSender()] }));
    await fireEvent.press(await screen.findByText('Jetzt erledigen'));
    expect(await screen.findByText('Was muss ich tun?')).toBeTruthy();
    expect(within(screen.getByTestId('screen-letter')).getByRole('header', { name: 'Kfz-Steuer 2027' })).toBeTruthy();
  });
  it('shows the empty state', async () => {
    await renderApp(await seededDeps({ letters: [makeLetter({ status: 'done' })], senders: [makeSender()] }));
    expect(await screen.findByText('Alles erledigt. Fuxi hält Wache.')).toBeTruthy();
  });
  it('switches to dark mode and stores it', async () => {
    const deps = await seededDeps();
    await renderApp(deps);
    await fireEvent.press(await screen.findByLabelText('Dunkles Design'));
    expect(screen.getByTestId('screen-home').props.style).toEqual(expect.objectContaining({ backgroundColor: '#10141F' }));
    expect((await deps.repo.getSettings()).theme).toBe('dark');
  });
  it('opens the done sheet from the quick check', async () => {
    await renderApp(await seededDeps({ letters, senders: [makeSender()] }));
    await fireEvent.press(await screen.findByLabelText('Erledigt: Kfz-Steuer 2027'));
    expect(await screen.findByText('Wie hast du es erledigt?')).toBeTruthy();
  });
});

describe('S7 tab bar', () => {
  it('has 4 tabs and the scan button; the letter card has its own action bar', async () => {
    await renderApp(await seededDeps({ letters, senders: [makeSender()] }));
    const bar = await screen.findByTestId('tab-bar');
    ['Start', 'Archiv', 'Scannen', 'Schreiben', 'Profil'].forEach((l) => expect(within(bar).getByLabelText(l)).toBeTruthy());
    await fireEvent.press(screen.getByText('Kfz-Steuer 2027'));
    const card = within(await screen.findByTestId('screen-letter'));
    expect(card.queryByTestId('tab-bar')).toBeNull();
    expect(card.getByTestId('letter-action-bar')).toBeTruthy();
  });
});

describe('A3 one page template', () => {
  it('every tab and stack page uses the shared header', async () => {
    await renderApp(await seededDeps({ letters, senders: [makeSender()] }));
    for (const [tab, id] of [['Start', 'screen-home'], ['Archiv', 'screen-archive'], ['Schreiben', 'screen-write'], ['Profil', 'screen-profile']]) {
      await fireEvent.press(await screen.findByLabelText(tab));
      expect(within(await screen.findByTestId(id)).getByTestId('screen-header')).toBeTruthy();
    }
    await fireEvent.press(screen.getByLabelText('Schreiben'));
    await fireEvent.press(within(await screen.findByTestId('screen-write')).getByText('Neuer Brief'));
    expect(within(await screen.findByTestId('screen-new-letter')).getByTestId('screen-header')).toBeTruthy();
    await fireEvent.press(within(screen.getByTestId('screen-new-letter')).getByLabelText('Zurück'));
    await fireEvent.press(await screen.findByLabelText('Start'));
    await fireEvent.press(await screen.findByText('Stromabrechnung'));
    expect(within(await screen.findByTestId('screen-letter')).getByTestId('screen-header')).toBeTruthy();
  });
});

describe('S9 notification centre', () => {
  it('shows the daily summary and opens a letter', async () => {
    await renderApp(await seededDeps({ letters, senders: [makeSender()] }));
    await fireEvent.press(await screen.findByLabelText('Mitteilungen'));
    expect(await screen.findByText('3 Briefe offen, 2 mit Frist')).toBeTruthy();
    await fireEvent.press(screen.getByText(/^Frist in 3 Tagen: Kfz-Steuer 2027/));
    expect(await screen.findByText('Was muss ich tun?')).toBeTruthy();
  });
});

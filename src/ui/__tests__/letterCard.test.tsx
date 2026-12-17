/** @file letterCard.test.tsx — Letter card (S4, A5), verify/edit (K2), reminders (K3), done (K4), original (S6), sender (S8). */
import { screen, fireEvent, waitFor, within } from '@testing-library/react-native';
import { renderApp, seededDeps } from '../testing/renderApp';
import { makeLetter, makeSender } from '../../domain/__tests__/fixtures';
import type { Letter } from '../../domain/types';

const sender = makeSender();

/** Queries scoped to the letter card (the start screen stays mounted below it). */
const card = () => within(screen.getByTestId('screen-letter'));

/**
 * Starts the app with the letter (plus extra letters) and opens it from the start screen.
 * @param letter Letter to show. @param extra Further letters.
 */
const openLetter = async (letter: Letter, extra: Letter[] = []) => {
  const deps = await seededDeps({ letters: [letter, ...extra], senders: [sender] });
  await renderApp(deps);
  await fireEvent.press(await screen.findByText(letter.title));
  await screen.findByText('Was muss ich tun?');
  return deps;
};

describe('S4 letter card', () => {
  it('shows sender, traffic light, todo, deadline and amount', async () => {
    await openLetter(makeLetter());
    expect(card().getByText('Hauptzollamt Düsseldorf')).toBeTruthy();
    expect(card().getByLabelText('Ampel: Dringend')).toBeTruthy();
    expect(card().getByText('187,00 € Kfz-Steuer bis Mi., 18.11. überweisen.')).toBeTruthy();
    expect(card().getByText('Mi., 18.11.2026')).toBeTruthy();
    expect(card().getByText('187,00 €')).toBeTruthy();
    expect(card().queryByText(/Wichtig – lass dich beraten/)).toBeNull();
  });
  it('warns about direct debit', async () => {
    await openLetter(makeLetter({ paymentMethod: 'direct_debit' }));
    expect(card().getByText('Automatische Abbuchung (Lastschrift) – bitte nicht selbst überweisen, sonst zahlst du doppelt.')).toBeTruthy();
  });
  it('marks refunds', async () => {
    await openLetter(makeLetter({ amountKind: 'refund', paymentMethod: 'none', actionRequired: false }));
    expect(card().getByText('Erstattung')).toBeTruthy();
    expect(card().getByLabelText('Ampel: Nur Info')).toBeTruthy();
  });
  it('cycles the traffic light on tap', async () => {
    await openLetter(makeLetter());
    await fireEvent.press(card().getByLabelText('Ampel: Dringend'));
    expect(await card().findByLabelText('Ampel: Bald erledigen')).toBeTruthy();
  });
  it('switches the explanation between original and simple', async () => {
    await openLetter(makeLetter());
    expect(card().getByText('Das Hauptzollamt hat die Kfz-Steuer berechnet.')).toBeTruthy();
    await fireEvent.press(card().getByText('Original'));
    expect(await card().findByText(/Festsetzung der Kraftfahrzeugsteuer/)).toBeTruthy();
  });
  it('shows the explanation in letter language and native language', async () => {
    const deps = await seededDeps({
      letters: [makeLetter({ explanationNative: 'اداره گمرک مالیات خودرو را حساب کرده است.', todoNative: 'پرداخت کن', nativeLanguage: 'fa' })],
      senders: [sender],
      settings: { language: 'fa' },
    });
    await renderApp(deps);
    await fireEvent.press(await screen.findByText('Kfz-Steuer 2027'));
    await screen.findByTestId('explain-native');
    expect(card().getByTestId('explanation-text').props.children).toBe('اداره گمرک مالیات خودرو را حساب کرده است.');
    await fireEvent.press(card().getByTestId('explain-letter'));
    expect(card().getByTestId('explanation-text').props.children).toBe('Das Hauptzollamt hat die Kfz-Steuer berechnet.');
    await fireEvent.press(card().getByTestId('explain-original'));
    expect(card().getByTestId('explanation-text').props.children).toMatch(/Festsetzung der Kraftfahrzeugsteuer/);
  });
  it('explains again after the language changed', async () => {
    const deps = await seededDeps({
      letters: [makeLetter({ explanationNative: 'توضیح', todoNative: 'کار', nativeLanguage: 'fa' })],
      senders: [sender],
      settings: { language: 'en', aiConnection: { provider: 'openai', model: 'gpt-4.1-mini', baseUrl: null } },
    });
    deps.ai.responses.letter_explanation = { explanationNative: 'The customs office calculated the car tax.', todoNative: 'Pay 187 €.' };
    await renderApp(deps);
    await fireEvent.press(await screen.findByText('Kfz-Steuer 2027'));
    await fireEvent.press(await screen.findByTestId('explain-again'));
    expect(await card().findByText('The customs office calculated the car tax.')).toBeTruthy();
    expect((await deps.repo.getLetter('l1'))?.nativeLanguage).toBe('en');
  });
  it('explains in the explanation language while the app stays German', async () => {
    const deps = await seededDeps({
      letters: [makeLetter({ explanationNative: 'اداره گمرک مالیات خودرو را حساب کرده است.', todoNative: 'پرداخت کن', nativeLanguage: 'fa' })],
      senders: [sender],
      settings: { language: 'de', explanationLanguage: 'fa' },
    });
    await renderApp(deps);
    await fireEvent.press(await screen.findByText('Kfz-Steuer 2027'));
    await screen.findByTestId('explain-native');
    expect(card().getByTestId('explanation-text').props.children).toBe('اداره گمرک مالیات خودرو را حساب کرده است.');
    expect(card().getByTestId('explain-native').props.accessibilityLabel).toContain('فارسی');
  });
  it('explains again in the explanation language', async () => {
    const deps = await seededDeps({
      letters: [makeLetter()],
      senders: [sender],
      settings: { language: 'de', explanationLanguage: 'fa', aiConnection: { provider: 'openai', model: 'gpt-4.1-mini', baseUrl: null } },
    });
    deps.ai.responses.letter_explanation = { explanationNative: 'توضیح تازه', todoNative: 'کار' };
    await renderApp(deps);
    await fireEvent.press(await screen.findByText('Kfz-Steuer 2027'));
    await fireEvent.press(await screen.findByTestId('explain-again'));
    expect(await card().findByText('توضیح تازه')).toBeTruthy();
    expect((await deps.repo.getLetter('l1'))?.nativeLanguage).toBe('fa');
  });
  it('shows the thread of a letter and its reply as chat bubbles', async () => {
    const deps = await seededDeps({ letters: [makeLetter()], senders: [sender] });
    await deps.repo.saveSentDraft({ id: 'd1', letterId: 'l1', way: 'pdf', to: 'Hauptzollamt Düsseldorf', subject: 'Antrag auf Ratenzahlung', body: 'Text', sentAt: '2026-11-16T10:00:00.000Z', layout: 'din5008' });
    await renderApp(deps);
    await fireEvent.press(await screen.findByText('Kfz-Steuer 2027'));
    expect(await screen.findByTestId('bubble-received-l1')).toBeTruthy();
    const sent = await screen.findByTestId('bubble-sent-d1');
    expect(within(sent).getByText('Antrag auf Ratenzahlung')).toBeTruthy();
    await fireEvent.press(sent);
    expect(await screen.findByTestId('screen-sent-letter')).toBeTruthy();
  });
  it('shows no thread card for a letter without replies', async () => {
    await openLetter(makeLetter());
    expect(screen.queryByTestId('thread-card')).toBeNull();
  });
  it('has one simple explanation when letter and native language are the same', async () => {
    await openLetter(makeLetter());
    expect(card().queryByTestId('explain-native')).toBeNull();
    expect(card().queryByTestId('explain-again')).toBeNull();
    expect(card().getByTestId('explain-letter')).toBeTruthy();
  });
  it('recomputes a relative deadline from the receipt date', async () => {
    await openLetter(makeLetter({ dueDate: null, dueRelativeDays: 21, receivedOn: '2026-11-15', letterType: 'hearing' }));
    expect(card().getByText('Wann hast du den Brief bekommen?')).toBeTruthy();
    expect(card().getByText('So., 06.12.2026')).toBeTruthy();
    await fireEvent.press(card().getByText('Gestern'));
    expect(await card().findByText('Sa., 05.12.2026')).toBeTruthy();
    expect(card().getByText(/4-Tages-Zugangsfiktion/)).toBeTruthy();
  });
  it('takes another receipt date and rejects a malformed one', async () => {
    await openLetter(makeLetter({ dueDate: null, dueRelativeDays: 21, receivedOn: '2026-11-15', letterType: 'hearing' }));
    await fireEvent.press(card().getByText('Anderes Datum'));
    await fireEvent.changeText(card().getByLabelText('Eingangsdatum'), '31.13.2026');
    await fireEvent.press(card().getByText('Datum übernehmen'));
    expect(await card().findByText('Bitte ein gültiges Datum eingeben (TT.MM.JJJJ).')).toBeTruthy();
    await fireEvent.changeText(card().getByLabelText('Eingangsdatum'), '10.11.2026');
    await fireEvent.press(card().getByText('Datum übernehmen'));
    expect(await card().findByText('Di., 01.12.2026')).toBeTruthy();
  });
  it('shows the weekend hint', async () => {
    await openLetter(makeLetter({ dueDate: '2026-11-21' }));
    expect(card().getByText(/Hinweis: Fällt auf ein Wochenende\/Feiertag/)).toBeTruthy();
  });
  it('goes back to the archive when opened there', async () => {
    await renderApp(await seededDeps({ letters: [makeLetter()], senders: [sender] }));
    await fireEvent.press(await screen.findByLabelText('Archiv'));
    await fireEvent.press(within(await screen.findByTestId('screen-archive')).getByText('Kfz-Steuer 2027'));
    await fireEvent.press(card().getByLabelText('Zurück'));
    await waitFor(() => expect(screen.queryByTestId('screen-letter')).toBeNull());
    expect(screen.getByTestId('screen-archive')).toBeTruthy();
  });
});

describe('K2 verify and edit', () => {
  it('removes "Nicht geprüft" after "Stimmt"', async () => {
    await openLetter(makeLetter());
    expect(card().getAllByText('Nicht geprüft').length).toBeGreaterThan(0);
    await fireEvent.press(card().getByText('Stimmt'));
    await waitFor(() => expect(card().queryByText('Nicht geprüft')).toBeNull());
  });
  it('asks to check uncertain values', async () => {
    await openLetter(makeLetter({ confidenceDue: 0.76 }));
    expect(card().getAllByText('Bitte prüfen').length).toBeGreaterThan(0);
  });
  it('edits the amount with the original quote in view', async () => {
    const deps = await openLetter(makeLetter());
    await fireEvent.press(card().getByText('Ändern'));
    expect(await screen.findByText('„bis zum 18.11.2026 zu entrichten“')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Betrag'), '1.234,56');
    await fireEvent.press(screen.getByText('Speichern'));
    expect(await card().findByText('1.234,56 €')).toBeTruthy();
    expect((await deps.repo.getLetter('l1'))?.verified).toBe(true);
  });
  it('sets payment way and "Keine Frist" in the edit sheet', async () => {
    const deps = await openLetter(makeLetter());
    await fireEvent.press(card().getByText('Ändern'));
    const sheet = within(await screen.findByTestId('sheet-edit-facts'));
    await fireEvent.press(sheet.getByText('Keine Frist'));
    expect(sheet.getByLabelText('Fristdatum').props.value).toBe('');
    await fireEvent.press(sheet.getByText('Lastschrift'));
    await fireEvent.press(sheet.getByText('Speichern'));
    expect(await card().findByText(/Automatische Abbuchung \(Lastschrift\)/)).toBeTruthy();
    const saved = await deps.repo.getLetter('l1');
    expect(saved?.dueDate).toBeNull();
    expect(saved?.paymentMethod).toBe('direct_debit');
  });
  it('sets the amount kind in the edit sheet', async () => {
    const deps = await openLetter(makeLetter());
    await fireEvent.press(card().getByText('Ändern'));
    const sheet = within(await screen.findByTestId('sheet-edit-facts'));
    await fireEvent.press(sheet.getByText('Erstattung'));
    await fireEvent.press(sheet.getByText('Speichern'));
    await waitFor(async () => expect((await deps.repo.getLetter('l1'))?.amountKind).toBe('refund'));
    expect(await card().findByLabelText('Ampel: Nur Info')).toBeTruthy();
  });
  it('rejects an invalid date in the edit sheet', async () => {
    await openLetter(makeLetter());
    await fireEvent.press(card().getByText('Ändern'));
    await fireEvent.changeText(await screen.findByLabelText('Fristdatum'), '31.02.2026');
    await fireEvent.press(screen.getByText('Speichern'));
    expect(await screen.findByText('Bitte ein gültiges Datum eingeben (TT.MM.JJJJ).')).toBeTruthy();
  });
});

describe('K3 reminders', () => {
  it('schedules the three default reminders', async () => {
    const deps = await openLetter(makeLetter({ dueDate: '2026-11-25' }));
    await fireEvent.press(card().getByText('Erinnern'));
    expect(await screen.findByText('7 Tage vorher')).toBeTruthy();
    expect(screen.getByText('Mi., 18.11. · 08:00')).toBeTruthy();
    await fireEvent.press(screen.getByText('Speichern'));
    await waitFor(() => expect(deps.notifications.scheduled).toHaveLength(3));
  });
  it('offers quick reminders without deadline', async () => {
    const deps = await openLetter(makeLetter({ dueDate: null }));
    await fireEvent.press(card().getByText('Erinnern'));
    expect(await screen.findByText('Morgen früh')).toBeTruthy();
    expect(screen.getByText('In 3 Tagen')).toBeTruthy();
    await fireEvent.press(screen.getByText('In 1 Woche'));
    await waitFor(() => expect(deps.notifications.scheduled).toHaveLength(1));
  });
});

describe('K4 done', () => {
  it('marks the letter as paid and allows reopening', async () => {
    await openLetter(makeLetter());
    await fireEvent.press(card().getByText('Erledigt'));
    await fireEvent.press(await screen.findByText('Bezahlt'));
    expect(await card().findByText('Erledigt: Bezahlt')).toBeTruthy();
    await fireEvent.press(card().getByText('Wieder öffnen'));
    expect(await card().findByText('Erinnern')).toBeTruthy();
  });
});

describe('S6 original view', () => {
  it('shows only the scanned pages with print, share and save right below, and shares one PDF', async () => {
    const deps = await seededDeps({ letters: [makeLetter({ originalText: 'Der Betrag ist bis zum 18.11.2026 zu entrichten.', dueSource: 'bis zum 18.11.2026 zu entrichten' })], senders: [sender] });
    await deps.repo.savePage({ id: 'p1', letterId: 'l1', number: 1, imagePath: 'file://p1.jpg', ocrConfidence: 0.9 });
    await deps.repo.savePage({ id: 'p2', letterId: 'l1', number: 2, imagePath: 'file://p2.jpg', ocrConfidence: 0.9 });
    await renderApp(deps);
    await fireEvent.press(await screen.findByText('Kfz-Steuer 2027'));
    await fireEvent.press(await card().findByText('Original-Brief'));
    const sheet = within(await screen.findByTestId('sheet-original'));
    expect(await sheet.findByLabelText('Seite 1')).toBeTruthy();
    expect(sheet.getByLabelText('Seite 2')).toBeTruthy();
    expect(sheet.queryByTestId('original-text')).toBeNull();
    expect(sheet.queryAllByTestId('highlight')).toHaveLength(0);
    const whole = JSON.stringify(screen.toJSON());
    const tree = whole.slice(whole.indexOf('sheet-original'));
    expect(tree).not.toContain('Der Betrag ist bis zum');
    const at = (t: string) => tree.indexOf(t);
    expect(at('Seite 2')).toBeGreaterThan(-1);
    expect(at('Seite 2')).toBeLessThan(at('Drucken'));
    expect(at('Drucken')).toBeLessThan(at('Teilen'));
    expect(at('Teilen')).toBeLessThan(at('Speichern'));
    await fireEvent.press(sheet.getByText('Teilen'));
    await waitFor(() => expect(deps.output.calls.map((c) => c.kind)).toEqual(['pdf', 'share']));
  });
});

describe('S8 sender sheet', () => {
  it('lists address, reference, default folder and all letters of the sender', async () => {
    const other = makeLetter({ id: 'l2', title: 'Kfz-Steuer 2026', status: 'done', doneReason: 'paid' });
    await openLetter(makeLetter(), [other]);
    await fireEvent.press(card().getByLabelText('Absender Hauptzollamt Düsseldorf'));
    const sheet = within(await screen.findByTestId('sheet-sender'));
    expect(sheet.getByText(/Postfach 10 12 51/)).toBeTruthy();
    expect(sheet.getByText('Zeichen: KFZ 4711-26')).toBeTruthy();
    expect(sheet.getByText('Standardordner: noch keiner')).toBeTruthy();
    expect(sheet.getByText('Kfz-Steuer 2026 · Erledigt')).toBeTruthy();
  });
});

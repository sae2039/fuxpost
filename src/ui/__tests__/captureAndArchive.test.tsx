/** @file captureAndArchive.test.tsx — Scan flow (K1), folder learning (K5), advertising (K6) and the archive (S5). */
import { screen, fireEvent, waitFor } from '@testing-library/react-native';
import { renderApp, seededDeps } from '../testing/renderApp';
import { makeLetter, makeSender, validAnalysis } from '../../domain/__tests__/fixtures';

/**
 * Taps the scan button, chooses the camera, takes both pages of the document scanner and finishes.
 */
const scanWithCamera = async () => {
  await fireEvent.press(await screen.findByLabelText('Scannen'));
  await fireEvent.press(await screen.findByText('Kamera'));
  await fireEvent.press(await screen.findByText('Automatisch zuschneiden'));
  await fireEvent.press(await screen.findByText('Fertig (2 Seiten)'));
};

describe('K1 capture', () => {
  it('scans, shows the four steps and opens the new letter with the folder question', async () => {
    const deps = await seededDeps();
    deps.ai.response = validAnalysis();
    let resolveOcr: () => void = () => undefined;
    const gate = new Promise<void>((r) => { resolveOcr = r; });
    const original = deps.ocr.recognize.bind(deps.ocr);
    deps.ocr.recognize = async () => { await gate; return original(); };
    await renderApp(deps);
    await scanWithCamera();
    expect(await screen.findByText('Fuxi liest deinen Brief …')).toBeTruthy();
    ['Text auf dem Handy erkennen & sensible Nummern schützen', 'Absender, Frist und Betrag finden', 'In einfachen Sätzen erklären', 'Passenden Ordner vorschlagen']
      .forEach((s) => expect(screen.getByText(s)).toBeTruthy());
    resolveOcr();
    expect(await screen.findByText('Vorschlag: Auto – stimmt das?')).toBeTruthy();
    expect((await deps.repo.listPages((await deps.repo.listLetters())[0].id))).toHaveLength(2);
  });
  it('imports from the gallery', async () => {
    const deps = await seededDeps();
    deps.ai.response = validAnalysis();
    await renderApp(deps);
    await fireEvent.press(await screen.findByLabelText('Scannen'));
    await fireEvent.press(await screen.findByText('Galerie'));
    expect(await screen.findByText('Vorschlag: Auto – stimmt das?')).toBeTruthy();
  });
  it('asks for a better photo when unreadable', async () => {
    const deps = await seededDeps();
    deps.ocr.confidence = 0.3;
    await renderApp(deps);
    await scanWithCamera();
    expect(await screen.findByText('Ich kann den Brief schlecht lesen – bitte noch einmal bei mehr Licht fotografieren.')).toBeTruthy();
    expect(await deps.repo.listLetters()).toEqual([]);
  });
  it('tells when it is not a letter', async () => {
    const deps = await seededDeps();
    deps.ai.response = { ...validAnalysis(), isLetter: false };
    await renderApp(deps);
    await scanWithCamera();
    expect(await screen.findByText('Das sieht nicht wie ein Brief oder Dokument aus.')).toBeTruthy();
  });
  it('shows a waiting letter when offline', async () => {
    const deps = await seededDeps();
    deps.network.online = false;
    await renderApp(deps);
    await scanWithCamera();
    expect(await screen.findByText('Wartet auf Verbindung')).toBeTruthy();
  });
});

describe('K5 folder learning', () => {
  it('learns the chosen folder and files the next letter automatically', async () => {
    const deps = await seededDeps();
    deps.ai.response = validAnalysis();
    await renderApp(deps);
    await scanWithCamera();
    await fireEvent.press(await screen.findByText('Steuern'));
    await waitFor(async () => expect((await deps.repo.listSenders())[0].defaultFolder).toBe('Steuern'));
    await fireEvent.press(screen.getByLabelText('Zurück'));
    await scanWithCamera();
    expect(await screen.findByText('Automatisch in „Steuern“ abgelegt')).toBeTruthy();
    expect(screen.queryByText('Vorschlag: Steuern – stimmt das?')).toBeNull();
  });
});

describe('K6 advertising', () => {
  it('throws advertising away', async () => {
    const deps = await seededDeps();
    deps.ai.response = { ...validAnalysis(), letterType: 'advertising', title: 'Super-Angebot' };
    await renderApp(deps);
    await scanWithCamera();
    await fireEvent.press(await screen.findByText('Wegwerfen'));
    await waitFor(async () => expect(await deps.repo.listLetters()).toEqual([]));
    expect(deps.files.deleted).toHaveLength(2);
    expect(await screen.findByText('Heute zu tun')).toBeTruthy();
  });
  it('keeps advertising as info', async () => {
    const deps = await seededDeps();
    deps.ai.response = { ...validAnalysis(), letterType: 'advertising', title: 'Super-Angebot' };
    await renderApp(deps);
    await scanWithCamera();
    await fireEvent.press(await screen.findByText('Trotzdem behalten'));
    expect(await screen.findByLabelText('Ampel: Nur Info')).toBeTruthy();
  });
});

describe('S5 archive', () => {
  const letters = [
    makeLetter({ id: 'tax', title: 'Kfz-Steuer 2027' }),
    makeLetter({ id: 'fine', title: 'Anhörung: 31 km/h zu schnell', folder: 'Behörden', dueDate: '2026-12-20', originalText: 'Vorgesehen sind eine Geldbuße von 260,00 EUR und ein Fahrverbot von einem Monat.' }),
    makeLetter({ id: 'old', title: 'Alter Brief', status: 'done', doneReason: 'filed', dueDate: null, amountValue: null, amountKind: 'none', paymentMethod: 'none' }),
  ];
  const open = async () => {
    await renderApp(await seededDeps({ letters, senders: [makeSender()] }));
    await fireEvent.press(await screen.findByLabelText('Archiv'));
  };
  it('finds a word from the original text with a snippet', async () => {
    await open();
    await fireEvent.changeText(await screen.findByPlaceholderText('Suchen in allen Briefen …'), 'Fahrverbot');
    expect(await screen.findByText('1 Treffer')).toBeTruthy();
    expect(screen.getByText(/Im Original: /)).toBeTruthy();
  });
  it('filters urgent letters and counts them', async () => {
    await open();
    expect(await screen.findByText('3 Treffer')).toBeTruthy();
    await fireEvent.press(screen.getByText('Dringend (Rot)'));
    expect(await screen.findByText('1 Treffer')).toBeTruthy();
  });
  it('filters by folder chip and has the sent folder', async () => {
    await open();
    await fireEvent.press(await screen.findByLabelText('Ordner Behörden'));
    expect(await screen.findByText('1 Treffer')).toBeTruthy();
    expect(screen.getByLabelText('Ordner Gesendet')).toBeTruthy();
  });
});

/** @file archiveSent.test.tsx — Letters the user wrote or let the AI write show up in the archive after sending and open with their text. */
import { screen, fireEvent, within } from '@testing-library/react-native';
import { renderApp, seededDeps } from '../testing/renderApp';
import { sampleProfile } from '../../domain/__tests__/fixtures';
import type { TestAppDeps } from '../../state/testing/testAppDeps';

/** Sends the open editor as PDF and returns to the start screen. */
const sendAndGoHome = async () => {
  await fireEvent.press(within(await screen.findByTestId('screen-editor')).getByText('Fertig – drucken oder senden'));
  await fireEvent.press(within(await screen.findByTestId('sheet-send')).getByText('Als PDF teilen'));
  await fireEvent.press(await screen.findByText('Als gesendet ablegen'));
  await fireEvent.press(within(await screen.findByTestId('screen-sent')).getByText('Zur Startseite'));
};

/** Opens the archive with the folder "Alle". */
const openArchive = async () => {
  await fireEvent.press(await screen.findByLabelText('Archiv'));
  return within(await screen.findByTestId('screen-archive'));
};

/**
 * Starts the app and opens "Neuer Brief" with a description.
 * @param deps Test dependencies. @param description Text typed in.
 */
const newLetter = async (deps: TestAppDeps, description: string) => {
  await renderApp(deps);
  await fireEvent.press(await screen.findByLabelText('Schreiben'));
  await fireEvent.press(within(await screen.findByTestId('screen-write')).getByText('Neuer Brief'));
  await fireEvent.changeText(await screen.findByLabelText('Was möchtest du schreiben?'), description);
};

describe('sent letters in the archive', () => {
  it('shows an own letter under "Alle" and opens it', async () => {
    const deps = await seededDeps({ settings: { profile: sampleProfile } });
    await newLetter(deps, 'Handyvertrag kündigen');
    await fireEvent.press(screen.getByLabelText('Weiter'));
    await fireEvent.changeText(await screen.findByLabelText('Firma'), 'Telko GmbH');
    await fireEvent.press(screen.getByLabelText('Brief schreiben lassen'));
    await sendAndGoHome();
    const archive = await openArchive();
    await fireEvent.press(await archive.findByText('Kündigung'));
    const sent = within(await screen.findByTestId('screen-sent-letter'));
    expect(sent.getByText(/hiermit kündige ich meinen Vertrag/)).toBeTruthy();
    expect(sent.getByTestId('preview-din5008')).toBeTruthy();
  });
  it('shows a letter written by the AI', async () => {
    const deps = await seededDeps({ settings: { profile: sampleProfile, aiConnection: { provider: 'openai', model: 'gpt-4.1-mini', baseUrl: null }, privacyMode: false } });
    deps.ai.responses.letter_writing = { to: 'Stadtwerke', subject: 'Zählerstand', body: 'Sehr geehrte Damen und Herren,\n\nmein Zählerstand ist 4711.\n\nMit freundlichen Grüßen\nAli E.' };
    await newLetter(deps, 'Zählerstand melden');
    await fireEvent.press(screen.getByText('Fuxi schreibt den Brief (KI)'));
    await sendAndGoHome();
    const archive = await openArchive();
    expect(await archive.findByText('Zählerstand')).toBeTruthy();
  });
});

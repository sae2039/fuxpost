/** @file reviewFixes.test.tsx — Fixes from the external review in the app: reply letter link, sample letter confirmation, draft saved on open, stable draft id (K1, K2, W1, W2). */
import { screen, fireEvent, waitFor, within } from '@testing-library/react-native';
import { renderApp, seededDeps } from '../testing/renderApp';
import { makeLetter, makeSender, sampleProfile } from '../../domain/__tests__/fixtures';

const connection = { provider: 'openai' as const, model: 'gpt-4.1-mini', baseUrl: null };

describe('K1 W1 free AI reply', () => {
  it('eigene_formulierung_haengt_am_brief_und_ist_beim_oeffnen_schon_gespeichert', async () => {
    const deps = await seededDeps({ letters: [makeLetter()], senders: [makeSender()], settings: { profile: sampleProfile, aiConnection: connection, privacyMode: false } });
    deps.ai.responses.letter_writing = { to: 'Amt', subject: 'Mehr Zeit', body: 'Text' };
    await renderApp(deps);
    await fireEvent.press(await screen.findByText('Kfz-Steuer 2027'));
    await fireEvent.press(within(await screen.findByTestId('screen-letter')).getByText('Antworten'));
    await fireEvent.changeText(await screen.findByLabelText('Eigene Formulierung'), 'Ich brauche Zeit');
    await fireEvent.press(screen.getByLabelText('Brief aus meinem Text schreiben'));
    await screen.findByTestId('screen-editor');
    await fireEvent.press(within(screen.getByTestId('screen-editor')).getByLabelText('Zurück'));
    await waitFor(async () => expect((await deps.repo.listWorkDrafts())[0]?.letterId).toBe('l1'));
  });
});

describe('W2 stable draft id', () => {
  it('die_route_traegt_die_entwurfs_id', async () => {
    const deps = await seededDeps({ letters: [makeLetter()], senders: [makeSender()], settings: { profile: sampleProfile, aiConnection: connection, privacyMode: false } });
    deps.ai.responses.letter_writing = { to: 'Amt', subject: 'Mehr Zeit', body: 'Text' };
    await renderApp(deps);
    await fireEvent.press(await screen.findByText('Kfz-Steuer 2027'));
    await fireEvent.press(within(await screen.findByTestId('screen-letter')).getByText('Antworten'));
    await fireEvent.changeText(await screen.findByLabelText('Eigene Formulierung'), 'Ich brauche Zeit');
    await fireEvent.press(screen.getByLabelText('Brief aus meinem Text schreiben'));
    await screen.findByTestId('screen-editor');
    await waitFor(async () => expect(await deps.repo.listWorkDrafts()).toHaveLength(1));
    const id = (await deps.repo.listWorkDrafts())[0].id;
    await fireEvent.changeText(screen.getByLabelText('Betreff'), 'Geändert');
    await waitFor(async () => expect((await deps.repo.getWorkDraft(id))?.content.subject).toBe('Geändert'));
    expect(await deps.repo.listWorkDrafts()).toHaveLength(1);
  });
});

describe('K2 sample letter', () => {
  it('musterbrief_entfernen_fragt_nach', async () => {
    const deps = await seededDeps({ letters: [makeLetter({ isSample: true })], senders: [makeSender()], settings: { profile: sampleProfile } });
    await deps.repo.saveSentDraft({ id: 'd1', letterId: 'l1', way: 'pdf', to: 'A', subject: 'Antwort', body: 'B', sentAt: '2026-11-16T09:00:00.000Z', layout: 'din5008' });
    await renderApp(deps);
    await fireEvent.press(await screen.findByText('Kfz-Steuer 2027'));
    await fireEvent.press(await screen.findByText('Musterbrief entfernen'));
    expect(await deps.repo.getLetter('l1')).not.toBeNull();
    await fireEvent.press(await screen.findByText('Endgültig löschen'));
    await waitFor(async () => expect(await deps.repo.getLetter('l1')).toBeNull());
  });
});

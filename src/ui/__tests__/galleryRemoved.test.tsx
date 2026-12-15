/** @file galleryRemoved.test.tsx — The Fuxi gallery is gone: no button, no screen, no route. */
import fs from 'fs';
import path from 'path';
import { screen, fireEvent, within } from '@testing-library/react-native';
import { renderApp, seededDeps } from '../testing/renderApp';

const SRC = path.resolve(__dirname, '../..');

describe('S1 gallery removed', () => {
  it('no_gallery_button', async () => {
    await renderApp(await seededDeps());
    await fireEvent.press(await screen.findByLabelText('Profil'));
    await fireEvent.press(await screen.findByLabelText('App'));
    const p = within(await screen.findByTestId('screen-profile'));
    expect(p.queryByText('Fuxi-Galerie')).toBeNull();
  });
  it('no_screen_file_and_no_route', () => {
    expect(fs.existsSync(path.join(SRC, 'ui/screens/FuxiGalleryScreen.tsx'))).toBe(false);
    for (const f of ['ui/navigation/RootNavigator.tsx', 'ui/navigation/types.ts', 'ui/navigation/rootNavigation.tsx']) {
      expect(fs.readFileSync(path.join(SRC, f), 'utf8')).not.toContain('FuxiGallery');
    }
  });
});

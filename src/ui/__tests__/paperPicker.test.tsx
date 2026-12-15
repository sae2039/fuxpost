/** @file paperPicker.test.tsx — The sheet picker offers A4, A5 and A3. */
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react-native';
import { PaperPicker } from '../components/PaperPicker';
import { createAppStore } from '../../state/appStore';
import { AppProvider } from '../../state/AppContext';
import { createTestDependencies } from '../../state/testing/testAppDeps';

describe('PaperPicker', () => {
  it('a5_waehlbar', async () => {
    const onChange = jest.fn();
    const deps = await createTestDependencies();
    await render(<AppProvider store={createAppStore(deps)} deps={deps}><PaperPicker paper={{ size: 'a4', orientation: 'portrait' }} onChange={onChange} /></AppProvider>);
    await fireEvent.press(screen.getByLabelText('A5'));
    expect(onChange).toHaveBeenCalledWith({ size: 'a5' });
    expect(screen.getByLabelText('A4')).toBeTruthy();
    expect(screen.getByLabelText('A3')).toBeTruthy();
  });
});

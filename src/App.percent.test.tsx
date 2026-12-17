// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';

vi.mock('virtual:pwa-register', () => ({ registerSW: () => {} }));
import App from './App';

describe('% used items end to end', () => {
  it('slide cotton to 75% → on the list → tick resets to 0% → untick restores', async () => {
    render(<App />);
    await screen.findByText('Welcome');
    fireEvent.click(screen.getByRole('checkbox', { name: 'Cotton pads' }));
    fireEvent.click(screen.getByText('Add 1 item'));

    const slider = await screen.findByRole('slider', { name: 'Cotton pads % used' }) as HTMLInputElement;
    expect(slider.value).toBe('0');

    fireEvent.change(slider, { target: { value: '70' } });
    await screen.findByText('70%');
    fireEvent.click(screen.getByText('List'));
    await screen.findByText('Nothing to buy');

    fireEvent.click(screen.getByText('Stock'));
    fireEvent.change(await screen.findByRole('slider', { name: 'Cotton pads % used' }), { target: { value: '75' } });
    await screen.findByText('75%');

    fireEvent.click(screen.getByText('List'));
    fireEvent.click(await screen.findByRole('button', { name: 'Bought Cotton pads' }));
    await screen.findByRole('button', { name: 'Untick Cotton pads' });

    fireEvent.click(screen.getByText('Stock'));
    expect(((await screen.findByRole('slider', { name: 'Cotton pads % used' })) as HTMLInputElement).value).toBe('0');

    fireEvent.click(screen.getByText('List'));
    fireEvent.click(await screen.findByRole('button', { name: 'Untick Cotton pads' }));
    fireEvent.click(screen.getByText('Stock'));
    await screen.findByText('75%');
    cleanup();
  });
});

// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, within, cleanup } from '@testing-library/react';

vi.mock('virtual:pwa-register', () => ({ registerSW: () => {} }));
import App from './App';

describe('App end to end', () => {
  it('setup → −1 twice → on the list → tick → untick', async () => {
    render(<App />);
    await screen.findByText('Welcome');
    fireEvent.click(screen.getByRole('checkbox', { name: 'Toothpaste' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Apples' }));
    fireEvent.click(screen.getByText('Add 2 items'));

    const minus = await screen.findByRole('button', { name: 'Opened a new Toothpaste' });
    expect(screen.getByText('4 / 4')).toBeTruthy();
    fireEvent.click(minus);
    await screen.findByText('3 / 4');
    expect(screen.getByText(/Opened Toothpaste/)).toBeTruthy(); // undo toast
    fireEvent.click(minus);
    await screen.findByText('2 / 4');

    fireEvent.click(screen.getByRole('radio', { name: 'Low' }));
    await screen.findByRole('radio', { name: 'Low', checked: true });

    fireEvent.click(screen.getByText('List'));
    const tp = await screen.findByRole('button', { name: 'Bought Toothpaste' });
    expect(screen.getByText('Pharmacy')).toBeTruthy();
    expect(screen.getByText('2 tube')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Bought Apples' })).toBeTruthy();

    fireEvent.click(tp);
    const untick = await screen.findByRole('button', { name: 'Untick Toothpaste' });
    expect(screen.queryByRole('button', { name: 'Bought Toothpaste' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Bought Apples' }));
    await screen.findByText('Nothing to buy');

    fireEvent.click(untick);
    await screen.findByRole('button', { name: 'Bought Toothpaste' });

    fireEvent.change(screen.getByPlaceholderText(/Add extra/), { target: { value: 'Birthday candles' } });
    fireEvent.click(within(screen.getByPlaceholderText(/Add extra/).closest('form')!).getByText('Add'));
    await screen.findByRole('button', { name: 'Bought Birthday candles' });

    fireEvent.click(screen.getByText('Settings'));
    await screen.findByText('Export backup');
    cleanup();
  });
});

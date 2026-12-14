// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { useState } from 'react';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';

afterEach(cleanup);
import { NumberField, cleanDigits } from './shared';

function Harness({ start = 2, min = 0 }: { start?: number; min?: number }) {
  const [v, setV] = useState(start);
  return <><NumberField aria-label="n" value={v} min={min} onChange={setV} /><output>{v}</output></>;
}
const input = () => screen.getByLabelText('n') as HTMLInputElement;
const stored = () => screen.getByRole('status').textContent;

describe('NumberField', () => {
  it('clearing then typing 4 gives 4, not 04', () => {
    render(<Harness />);
    fireEvent.change(input(), { target: { value: '' } });
    expect(input().value).toBe('');
    fireEvent.change(input(), { target: { value: '4' } });
    expect(input().value).toBe('4');
    expect(stored()).toBe('4');
  });

  it('strips a leading zero and non-digits', () => {
    render(<Harness />);
    fireEvent.change(input(), { target: { value: '04' } });
    expect(input().value).toBe('4');
    expect(cleanDigits('0012a')).toBe('12');
    expect(cleanDigits('0')).toBe('0');
  });

  it('an empty field becomes the minimum on blur', () => {
    render(<Harness start={3} min={1} />);
    fireEvent.change(input(), { target: { value: '' } });
    fireEvent.blur(input());
    expect(input().value).toBe('1');
    expect(stored()).toBe('1');
  });
});

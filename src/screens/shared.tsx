import { useEffect, useState, type InputHTMLAttributes } from 'react';

/** Keep only digits and drop leading zeros ("04" → "4", "0" stays "0"). */
export const cleanDigits = (v: string) => v.replace(/\D/g, '').replace(/^0+(?=\d)/, '');

/**
 * Whole-number input that may be empty while typing, so clearing it and typing
 * "4" gives 4, not "04". An empty field falls back to `min` when you leave it.
 */
export function NumberField({ value, min = 0, onChange, ...rest }: {
  value: number; min?: number; onChange: (n: number) => void;
} & Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'min' | 'type'>) {
  const [text, setText] = useState(String(value));
  // Follow outside changes (e.g. reorder point tracking the target) unless they match what is typed.
  useEffect(() => { setText(t => (t === '' || Number(t) === value ? t : String(value))); }, [value]);
  return (
    <input
      {...rest} type="text" inputMode="numeric" pattern="[0-9]*" autoComplete="off" value={text}
      onFocus={e => e.target.select()}
      onChange={e => {
        const d = cleanDigits(e.target.value);
        setText(d);
        if (d !== '') onChange(Math.max(min, Number(d)));
      }}
      onBlur={() => {
        const n = text === '' ? min : Math.max(min, Number(text));
        setText(String(n));
        if (n !== value) onChange(n);
      }}
    />
  );
}

/** A number that turns into an input when tapped. Commits on Enter or blur. */
export function NumberTap({ value, label, className, onCommit }: {
  value: number; label: string; className?: string; onCommit: (n: number) => void;
}) {
  const [editing, setEditing] = useState(false);
  if (editing) {
    return (
      <input
        className="count-input" type="text" inputMode="numeric" pattern="[0-9]*" autoComplete="off" autoFocus
        defaultValue={value} aria-label="Exact amount"
        onFocus={e => e.target.select()}
        onInput={e => { const t = e.target as HTMLInputElement; t.value = cleanDigits(t.value); }}
        onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }}
        onBlur={e => {
          setEditing(false);
          const n = parseInt(e.target.value, 10);
          if (!Number.isNaN(n) && n >= 0 && n !== value) onCommit(n);
        }}
      />
    );
  }
  return <button className={className} onClick={() => setEditing(true)}>{label}</button>;
}

/** Categories in settings order, then any others alphabetically. */
export function groupBy<T>(rows: T[], key: (r: T) => string, order: string[] = []): [string, T[]][] {
  const m = new Map<string, T[]>();
  for (const r of rows) {
    const k = key(r);
    if (!m.has(k)) m.set(k, []);
    m.get(k)!.push(r);
  }
  const rank = (k: string) => { const i = order.indexOf(k); return i < 0 ? order.length : i; };
  return [...m.entries()].sort(([a], [b]) => rank(a) - rank(b) || a.localeCompare(b));
}

export const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

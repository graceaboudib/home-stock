import { useState } from 'react';

/** A number that turns into an input when tapped. Commits on Enter or blur. */
export function NumberTap({ value, label, className, onCommit }: {
  value: number; label: string; className?: string; onCommit: (n: number) => void;
}) {
  const [editing, setEditing] = useState(false);
  if (editing) {
    return (
      <input
        className="count-input" type="number" inputMode="numeric" min={0} autoFocus
        defaultValue={value} aria-label="Exact amount"
        onFocus={e => e.target.select()}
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

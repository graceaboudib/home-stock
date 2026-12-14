import { useRef, useState } from 'react';
import type { Change, ListRow, Reason } from '../logic/types';
import { NumberTap, groupBy } from './shared';

export interface Ticked { id: number; row: ListRow; undo: Change; }

interface Props {
  rows: ListRow[]; ticked: Ticked[];
  onTick: (r: ListRow) => void; onUntick: (t: Ticked) => void; onSkip: (r: ListRow) => void;
  onQty: (r: ListRow, n: number) => void; onAddExtra: (name: string) => void;
}

const REASON: Record<Reason, string> = { low: 'Low', out: 'Out', weekly: 'Weekly', extra: 'Extra' };

function Row({ row, onTick, onSkip, onQty }: {
  row: ListRow; onTick: () => void; onSkip: () => void; onQty: (n: number) => void;
}) {
  const weekly = row.reasons.includes('weekly');
  const [open, setOpen] = useState(false);
  const start = useRef<number | null>(null);
  return (
    <div className="row" style={{ padding: 0, overflow: 'hidden' }}>
      {weekly && open && <button className="skip-btn" onClick={onSkip}>Skip this week</button>}
      <div
        className="row swipe" style={{ flex: 1, border: 0, transform: open ? 'translateX(-110px)' : undefined }}
        onTouchStart={e => { start.current = e.touches[0].clientX; }}
        onTouchEnd={e => {
          if (!weekly || start.current === null) return;
          const dx = e.changedTouches[0].clientX - start.current;
          if (dx < -40) setOpen(true); else if (dx > 40) setOpen(false);
          start.current = null;
        }}
      >
        <button className="name" style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}
          onClick={() => (open ? setOpen(false) : onTick())} aria-label={`Bought ${row.name}`}>
          <span className="tick" />
          <span style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
            <span>{row.name}</span>
            <span className="sub">
              {row.reasons.map(r => <span key={r} className={`chip ${r}`}>{REASON[r]}</span>)}
              {weekly && <span className="muted"> ← swipe to skip</span>}
            </span>
          </span>
        </button>
        <NumberTap className="qty" value={row.qty} onCommit={onQty}
          label={`${row.qty}${row.unit ? ` ${row.unit}` : ''}`} />
      </div>
    </div>
  );
}

export default function List({ rows, ticked, onTick, onUntick, onSkip, onQty, onAddExtra }: Props) {
  const [extra, setExtra] = useState('');
  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const name = extra.trim();
    if (name) onAddExtra(name);
    setExtra('');
  };

  return (
    <div className="screen">
      <div className="sticky">
        <div className="header"><h1>Shopping list</h1></div>
        <form className="add-extra" onSubmit={add}>
          <input placeholder="Add extra, e.g. batteries" value={extra} onChange={e => setExtra(e.target.value)}
            enterKeyHint="done" />
          <button className="btn" type="submit" disabled={!extra.trim()}>Add</button>
        </form>
      </div>

      {rows.length === 0 && (
        <div className="empty">
          <div className="big">🎉</div>
          <h2>Nothing to buy</h2>
          <p>Everything is stocked. Items appear here when they run low.</p>
        </div>
      )}

      {groupBy(rows, r => r.store).map(([store, inStore]) => (
        <section key={store || '-'}>
          <h2 className="group-title store">{store || 'Any store'}</h2>
          {groupBy(inStore, r => r.category).map(([cat, catRows]) => (
            <div key={cat}>
              <h3 className="group-title">{cat}</h3>
              <div className="card">
                {catRows.map(r => (
                  <Row key={r.key} row={r} onTick={() => onTick(r)} onSkip={() => onSkip(r)} onQty={n => onQty(r, n)} />
                ))}
              </div>
            </div>
          ))}
        </section>
      ))}

      {ticked.length > 0 && (
        <section>
          <h2 className="group-title store">Bought</h2>
          <div className="card">
            {ticked.map(t => (
              <div className="row bought" key={t.id}>
                <button className="name" style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}
                  onClick={() => onUntick(t)} aria-label={`Untick ${t.row.name}`}>
                  <span className="tick done">✓</span>
                  <span>{t.row.name}</span>
                </button>
                <span className="muted" style={{ paddingRight: 12 }}>{t.row.qty}</span>
              </div>
            ))}
          </div>
          <p className="hint" style={{ marginTop: 8 }}>Tap a bought item to undo it.</p>
        </section>
      )}
    </div>
  );
}

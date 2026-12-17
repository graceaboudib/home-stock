import { useEffect, useRef, useState } from 'react';
import type { Item, Level, Settings } from '../logic/types';
import { usedOf, thresholdOf } from '../logic/list';
import { NumberTap, groupBy } from './shared';

interface Props {
  items: Item[]; settings: Settings; onList: Set<string>;
  onOpen: (i: Item) => void; onSetCount: (i: Item, n: number) => void;
  onSetLevel: (i: Item, l: Level) => void; onSetUsed: (i: Item, pct: number) => void;
  onEdit: (i: Item | 'new') => void;
}

const LEVELS: [Level, string][] = [['plenty', 'Plenty'], ['low', 'Low'], ['out', 'Out']];

/** "% used" slider. Follows the value while you drag and saves once, when you let go. */
function UsedSlider({ item, onCommit }: { item: Item; onCommit: (pct: number) => void }) {
  const saved = usedOf(item);
  const [v, setV] = useState(saved);
  const dragging = useRef(false);
  useEffect(() => { if (!dragging.current) setV(saved); }, [saved]);
  const commit = (n: number) => { dragging.current = false; if (n !== saved) onCommit(n); };
  // iOS fires both pointerup and touchend for one release: only the first one saves.
  const release = (n: number) => { if (dragging.current) commit(n); };
  const low = v >= thresholdOf(item);
  return (
    <div className="used">
      <span className={`pct${low ? ' low' : ''}`}>{v}%</span>
      <input
        type="range" min={0} max={100} step={5} value={v}
        aria-label={`${item.name} % used`} aria-valuetext={`${v}% used`}
        style={{ '--pct': `${v}%` } as React.CSSProperties}
        onPointerDown={() => { dragging.current = true; }}
        onTouchStart={() => { dragging.current = true; }}
        onChange={e => { const n = Number(e.target.value); setV(n); if (!dragging.current) commit(n); }}
        onPointerUp={e => release(Number(e.currentTarget.value))}
        onTouchEnd={e => release(Number(e.currentTarget.value))}
        onPointerCancel={e => release(Number(e.currentTarget.value))}
      />
    </div>
  );
}

export default function Stock({ items, settings, onList, onOpen, onSetCount, onSetLevel, onSetUsed, onEdit }: Props) {
  const [q, setQ] = useState('');
  const needle = q.trim().toLowerCase();
  const match = (i: Item) => !needle || i.name.toLowerCase().includes(needle);
  const active = items.filter(i => !i.archived && match(i)).sort((a, b) => a.name.localeCompare(b.name));
  const archived = items.filter(i => i.archived && match(i));

  const row = (i: Item) => (
    <div className="row" key={i.id}>
      <button className="name" onClick={() => onEdit(i)}>
        <span>{i.name}{onList.has(i.id) && <span className="dot" aria-label="on the list" />}</span>
        {(i.unit || i.weekly || i.kind === 'percent') && (
          <span className="sub">
            {[i.kind === 'percent' && '% used', i.unit, i.weekly && 'weekly'].filter(Boolean).join(' · ')}
          </span>
        )}
      </button>
      {i.kind === 'counted' ? (
        <>
          <NumberTap
            className={`count${i.onHand <= i.reorderPoint ? ' low' : ''}`}
            value={i.onHand} label={`${i.onHand} / ${i.target}`} onCommit={n => onSetCount(i, n)}
          />
          <button className="minus" disabled={i.onHand <= 0} onClick={() => onOpen(i)}
            aria-label={`Opened a new ${i.name}`}>−1</button>
        </>
      ) : i.kind === 'percent' ? (
        <UsedSlider item={i} onCommit={p => onSetUsed(i, p)} />
      ) : (
        <div className="seg" role="radiogroup" aria-label={`${i.name} level`}>
          {LEVELS.map(([l, label]) => (
            <button key={l} role="radio" aria-checked={i.level === l}
              className={i.level === l ? `on ${l}` : ''}
              onClick={() => i.level !== l && onSetLevel(i, l)}>{label}</button>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <div className="screen">
      <div className="sticky">
        <div className="header">
          <h1>Stock</h1>
          <button className="icon-btn" aria-label="Add item" onClick={() => onEdit('new')}>+</button>
        </div>
        <input type="search" placeholder="Search" value={q} onChange={e => setQ(e.target.value)} />
      </div>

      {items.length === 0 && (
        <div className="empty"><div className="big">📦</div><h2>No items yet</h2><p>Tap + to add one.</p></div>
      )}
      {groupBy(active, i => i.category, settings.categories).map(([cat, rows]) => (
        <section key={cat}>
          <h3 className="group-title">{cat}</h3>
          <div className="card">{rows.map(row)}</div>
        </section>
      ))}
      {archived.length > 0 && (
        <details>
          <summary className="group-title">Archived ({archived.length})</summary>
          <div className="card">
            {archived.map(i => (
              <div className="row" key={i.id}>
                <button className="name muted" onClick={() => onEdit(i)}><span>{i.name}</span></button>
              </div>
            ))}
          </div>
        </details>
      )}
    </div>
  );
}

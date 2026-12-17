import { useState } from 'react';
import type { Item, Kind, Settings } from '../logic/types';
import { newItem, defaultReorderPoint, usedOf, thresholdOf } from '../logic/list';
import { db, deleteItem } from '../db';
import { NumberField } from './shared';

const KIND_LABEL: Record<Kind, string> = { counted: 'Counted', level: 'Level', percent: '% used' };

export default function ItemEditor({ item, settings, onClose }: {
  item: Item | 'new'; settings: Settings; onClose: () => void;
}) {
  const isNew = item === 'new';
  const [f, setF] = useState<Item>(() =>
    isNew ? newItem({ name: '', kind: 'counted', category: settings.categories[0] ?? 'Other', store: settings.stores[0] ?? '' }) : item);
  const [rpTouched, setRpTouched] = useState(!isNew && f.reorderPoint !== defaultReorderPoint(f.target));
  const set = (p: Partial<Item>) => setF(x => ({ ...x, ...p }));

  const categories = settings.categories.includes(f.category) ? settings.categories : [...settings.categories, f.category];
  const stores = !f.store || settings.stores.includes(f.store) ? settings.stores : [...settings.stores, f.store];

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!f.name.trim()) return;
    await db.items.put({ ...f, name: f.name.trim() });
    onClose();
  };

  return (
    <div className="sheet" role="dialog" aria-label={isNew ? 'New item' : `Edit ${f.name}`}>
      <form className="screen form" onSubmit={save}>
        <div className="header">
          <button type="button" className="btn secondary" onClick={onClose}>Cancel</button>
          <h1 style={{ fontSize: 20, textAlign: 'center' }}>{isNew ? 'New item' : 'Edit item'}</h1>
          <button type="submit" className="btn" disabled={!f.name.trim()}>Save</button>
        </div>

        <label>Name<input value={f.name} onChange={e => set({ name: e.target.value })} autoFocus={isNew} placeholder="e.g. Toothpaste" /></label>

        <div className="seg" role="radiogroup" aria-label="Kind">
          {(['counted', 'level', 'percent'] as Kind[]).map(k => (
            <button type="button" key={k} role="radio" aria-checked={f.kind === k} style={{ flex: 1 }}
              className={f.kind === k ? 'on plenty' : ''} onClick={() => set({ kind: k })}>
              {KIND_LABEL[k]}
            </button>
          ))}
        </div>

        {f.kind === 'counted' && (<>
          <div className="two">
            <label>Target<NumberField value={f.target}
              onChange={t => { set(rpTouched ? { target: t } : { target: t, reorderPoint: defaultReorderPoint(t) }); }} /></label>
            <label>Reorder at<NumberField value={f.reorderPoint}
              onChange={n => { setRpTouched(true); set({ reorderPoint: n }); }} /></label>
          </div>
          <p className="hint">Goes on the list when you have {f.reorderPoint} or fewer; buys up to {f.target}.</p>
          <label>On hand now<NumberField value={f.onHand} onChange={n => set({ onHand: n })} /></label>
        </>)}

        {f.kind === 'percent' && (<>
          <div className="two">
            <label>Add to list at (% used)<NumberField value={thresholdOf(f)} min={1}
              onChange={n => set({ useThreshold: Math.min(100, n) })} /></label>
            <label>Used now (%)<NumberField value={usedOf(f)}
              onChange={n => set({ used: Math.min(100, n) })} /></label>
          </div>
          <p className="hint">Goes on the list at {thresholdOf(f)}% used; buys {f.buyQty}. Ticking it as bought resets it to 0%.</p>
        </>)}
        {f.kind === 'level' && (
          <p className="hint">Goes on the list when set to Low or Out; buys {f.buyQty}.</p>
        )}

        <label>{f.kind === 'counted' ? 'Buy quantity (weekly)' : 'Buy quantity'}
          <NumberField value={f.buyQty} min={1} onChange={n => set({ buyQty: n })} /></label>

        <div className="switch-row card" style={{ padding: '4px 14px' }}>
          <span>Weekly staple</span>
          <input type="checkbox" checked={f.weekly} onChange={e => set({ weekly: e.target.checked })} aria-label="Weekly staple" />
        </div>

        <label>Category
          <select value={f.category} onChange={e => set({ category: e.target.value })}>
            {categories.map(c => <option key={c}>{c}</option>)}
          </select></label>
        <div className="two">
          <label>Store
            <select value={f.store ?? ''} onChange={e => set({ store: e.target.value })}>
              <option value="">Any store</option>
              {stores.map(s => <option key={s}>{s}</option>)}
            </select></label>
          <label>Unit<input value={f.unit ?? ''} onChange={e => set({ unit: e.target.value })} placeholder="tube, pack…" /></label>
        </div>

        {!isNew && (
          <div className="two" style={{ marginTop: 12 }}>
            <button type="button" className="btn secondary" onClick={async () => {
              await db.items.put({ ...f, archived: !f.archived }); onClose();
            }}>{f.archived ? 'Unarchive' : 'Archive'}</button>
            <button type="button" className="btn danger" onClick={async () => {
              if (confirm(`Delete ${f.name}? This cannot be undone.`)) { await deleteItem(f.id); onClose(); }
            }}>Delete</button>
          </div>
        )}
      </form>
    </div>
  );
}

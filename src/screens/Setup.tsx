import { useState } from 'react';
import type { Item, Settings } from '../logic/types';
import { SEED } from '../seed';
import { newItem, defaultReorderPoint } from '../logic/list';
import { db, saveSettings } from '../db';
import { groupBy, DAYS, NumberField } from './shared';

/** First-run checklist. Also reachable from Settings to add more starter items. */
export default function Setup({ settings, existing }: { settings: Settings; existing: Item[] }) {
  const have = new Set(existing.map(i => i.name.toLowerCase()));
  const [rows, setRows] = useState(() =>
    SEED.filter(s => !have.has(s.name.toLowerCase())).map(s => ({ ...s, on: false, onHand: s.qty })));
  const [day, setDay] = useState(settings.shoppingDay);
  const upd = (name: string, p: Partial<(typeof rows)[number]>) =>
    setRows(rs => rs.map(r => (r.name === name ? { ...r, ...p } : r)));
  const chosen = rows.filter(r => r.on);

  const finish = async (add: boolean) => {
    if (add) {
      await db.items.bulkPut(chosen.map(r => newItem({
        name: r.name, kind: r.kind, category: r.category, store: r.store, unit: r.unit, weekly: !!r.weekly,
        ...(r.kind === 'counted'
          ? { target: r.qty, reorderPoint: defaultReorderPoint(r.qty), onHand: r.onHand }
          : r.kind === 'percent' ? { buyQty: 1, used: 0 }
          : { buyQty: r.weekly ? r.qty : 1, level: 'plenty' }),
      })));
    }
    await saveSettings({ ...settings, shoppingDay: day, setupDone: true });
  };

  return (
    <div className="app">
      <div className="screen" style={{ paddingBottom: 'calc(96px + env(safe-area-inset-bottom))' }}>
        <div className="header"><h1>{existing.length ? 'Add common items' : 'Welcome'}</h1></div>
        <p className="muted" style={{ marginTop: 0 }}>
          Tick what you keep at home. For counted items, set how many you <b>have</b> now and how many you <b>want</b> after shopping.
          Long-lasting items (cotton, detergent, spices) are tracked by <b>% used</b> and go on the list at 75%.
          You can change everything later.
        </p>
        <label className="form" style={{ gap: 6 }}>
          <span className="muted" style={{ fontSize: 14 }}>Shopping day</span>
          <select value={day} onChange={e => setDay(Number(e.target.value))}>
            {DAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}
          </select>
        </label>

        {groupBy(rows, r => r.category, settings.categories).map(([cat, list]) => (
          <section key={cat}>
            <h3 className="group-title">{cat}</h3>
            <div className="card">
              {list.map(r => (
                <div key={r.name} className={`row setup-row${r.on ? '' : ' off'}`}>
                  <input type="checkbox" className="check" checked={r.on} aria-label={r.name}
                    onChange={e => upd(r.name, { on: e.target.checked })} />
                  <button className="name" onClick={() => upd(r.name, { on: !r.on })}>
                    <span>{r.name}</span>
                    <span className="sub">{r.kind === 'counted' ? r.unit : r.kind === 'percent' ? '% used' : 'Plenty / Low / Out'}{r.weekly ? ' · weekly' : ''}</span>
                  </button>
                  {r.kind === 'counted' ? (<>
                    <label className="sub" style={{ textAlign: 'center' }}>have
                      <NumberField className="num" value={r.onHand} aria-label={`${r.name} have`}
                        onChange={n => upd(r.name, { onHand: n, on: true })} /></label>
                    <label className="sub" style={{ textAlign: 'center' }}>want
                      <NumberField className="num" value={r.qty} aria-label={`${r.name} want`}
                        onChange={n => upd(r.name, { qty: n, on: true })} /></label>
                  </>) : r.weekly && (
                    <label className="sub" style={{ textAlign: 'center' }}>buy
                      <NumberField className="num" value={r.qty} min={1} aria-label={`${r.name} buy`}
                        onChange={n => upd(r.name, { qty: n, on: true })} /></label>
                  )}
                </div>
              ))}
            </div>
          </section>
        ))}
        <p style={{ textAlign: 'center' }}>
          <button className="btn secondary" onClick={() => finish(false)}>
            {existing.length ? 'Back without adding' : 'Skip, start empty'}
          </button>
        </p>
      </div>
      <div className="setup-footer">
        <button className="btn block" disabled={!chosen.length} onClick={() => finish(true)}>
          {chosen.length ? `Add ${chosen.length} item${chosen.length > 1 ? 's' : ''}` : 'Tick the items you use'}
        </button>
      </div>
    </div>
  );
}

import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, getSettings, applyChange, ensureWeekly } from './db';
import { deriveList, weekKey, applyOpen, applySetCount, applySetLevel, applySetUsed, applyTick, applySkip, uid, weeklyId } from './logic/list';
import type { Change, Item, Level, ListRow, Mutation } from './logic/types';
import Stock from './screens/Stock';
import List, { type Ticked } from './screens/List';
import ItemEditor from './screens/ItemEditor';
import Setup from './screens/Setup';
import SettingsScreen from './screens/Settings';

type Tab = 'stock' | 'list' | 'settings';
interface Toast { id: number; text: string; undo?: Change; }

export default function App() {
  const items = useLiveQuery(() => db.items.toArray(), []);
  const extras = useLiveQuery(() => db.extras.toArray(), []);
  const weekly = useLiveQuery(() => db.weekly.toArray(), []);
  const settings = useLiveQuery(() => getSettings(), []);

  const [tab, setTab] = useState<Tab>('stock');
  const [editing, setEditing] = useState<Item | 'new' | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const [overrides, setOverrides] = useState<Record<string, number>>({});
  const [ticked, setTicked] = useState<Ticked[]>([]);
  const [today, setToday] = useState(() => new Date());

  // Re-check the date whenever the app comes back to the foreground.
  useEffect(() => {
    const f = () => { if (document.visibilityState === 'visible') setToday(new Date()); };
    document.addEventListener('visibilitychange', f);
    return () => document.removeEventListener('visibilitychange', f);
  }, []);

  const week = settings ? weekKey(today, settings.shoppingDay) : '';
  useEffect(() => { if (week && settings?.setupDone) ensureWeekly(week); }, [week, settings?.setupDone]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast]);

  const list = useMemo(
    () => (items && weekly && extras ? deriveList(items, weekly, extras, week, overrides) : []),
    [items, weekly, extras, week, overrides],
  );
  const onList = useMemo(() => new Set(list.map(r => r.itemId).filter(Boolean) as string[]), [list]);

  if (!items || !extras || !weekly || !settings) return null;
  if (!settings.setupDone) return <Setup settings={settings} existing={items} />;

  const run = async (m: Mutation | null, text?: string) => {
    if (!m) return;
    await applyChange(m.apply);
    if (text) setToast({ id: Date.now(), text, undo: m.undo });
  };

  const tick = async (row: ListRow) => {
    const item = items.find(i => i.id === row.itemId);
    const extra = extras.find(e => e.id === row.extraId);
    const prev = item ? weekly.find(w => w.id === weeklyId(item.id, week)) : undefined;
    const m = applyTick(row, row.qty, item, extra, week, Date.now(), prev);
    await applyChange(m.apply);
    setTicked(t => [{ id: Date.now() + Math.random(), row, undo: m.undo }, ...t]);
    setOverrides(({ [row.key]: _, ...rest }) => rest);
  };
  const untick = async (t: Ticked) => {
    await applyChange(t.undo);
    setTicked(all => all.filter(x => x !== t));
  };
  const skip = (row: ListRow) => {
    const prev = weekly.find(w => w.id === weeklyId(row.itemId!, week));
    run(applySkip(row.itemId!, week, prev), `Skipped ${row.name} this week`);
  };
  const addExtra = (name: string) =>
    db.extras.add({ id: uid(), name, qty: 1, addedAt: Date.now() });

  return (
    <div className="app">
      {tab === 'stock' && (
        <Stock
          items={items} settings={settings} onList={onList}
          onOpen={i => run(applyOpen(i, Date.now()), `Opened ${i.name} · ${i.onHand - 1} left`)}
          onSetCount={(i, n) => run(applySetCount(i, n, Date.now()))}
          onSetLevel={(i, l: Level) => run(applySetLevel(i, l, Date.now()))}
          onSetUsed={(i, p) => run(applySetUsed(i, p, Date.now()))}
          onEdit={setEditing}
        />
      )}
      {tab === 'list' && (
        <List
          rows={list} ticked={ticked}
          onTick={tick} onUntick={untick} onSkip={skip} onAddExtra={addExtra}
          onQty={(row, n) => setOverrides(o => ({ ...o, [row.key]: n }))}
        />
      )}
      {tab === 'settings' && <SettingsScreen settings={settings} />}

      {editing && <ItemEditor item={editing} settings={settings} onClose={() => setEditing(null)} />}

      {toast && (
        <div className="toast" role="status" key={toast.id}>
          <span>{toast.text}</span>
          {toast.undo && (
            <button onClick={() => { applyChange(toast.undo!); setToast(null); }}>Undo</button>
          )}
        </div>
      )}

      <nav className="tabs">
        <button className={tab === 'stock' ? 'on' : ''} onClick={() => setTab('stock')}>
          <span className="ic">🏠</span>Stock
        </button>
        <button className={tab === 'list' ? 'on' : ''} onClick={() => setTab('list')}>
          <span className="ic">🛒</span>List
          {list.length > 0 && <span className="badge">{list.length}</span>}
        </button>
        <button className={tab === 'settings' ? 'on' : ''} onClick={() => setTab('settings')}>
          <span className="ic">⚙️</span>Settings
        </button>
      </nav>
    </div>
  );
}

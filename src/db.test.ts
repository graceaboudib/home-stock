import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { db, applyChange, ensureWeekly, exportJson, importJson, resetAll, getSettings, saveSettings } from './db';
import { newItem, applyOpen, deriveList } from './logic/list';

const WEEK = '2026-12-19';

beforeEach(resetAll);

describe('db', () => {
  it('applies and undoes a mutation', async () => {
    const t = newItem({ name: 'Toothpaste', kind: 'counted', target: 4, onHand: 4 });
    await db.items.put(t);
    const m = applyOpen(t, 1)!;
    await applyChange(m.apply);
    expect((await db.items.get(t.id))!.onHand).toBe(3);
    expect(await db.events.count()).toBe(1);
    await applyChange(m.undo);
    expect((await db.items.get(t.id))!.onHand).toBe(4);
    expect(await db.events.count()).toBe(0);
  });

  it('ensureWeekly writes pending entries once per week', async () => {
    await db.items.bulkPut([
      newItem({ id: 's', name: 'Salad', kind: 'level', weekly: true }),
      newItem({ id: 'x', name: 'Old', kind: 'level', weekly: true, archived: true }),
    ]);
    await ensureWeekly(WEEK);
    await ensureWeekly(WEEK);
    const w = await db.weekly.toArray();
    expect(w).toEqual([{ id: `s|${WEEK}`, itemId: 's', week: WEEK, status: 'pending' }]);
    expect(deriveList(await db.items.toArray(), w, [], WEEK, {})).toHaveLength(1);
  });

  it('export then import into a fresh install restores everything', async () => {
    await db.items.put(newItem({ name: 'Apples', kind: 'level', level: 'low' }));
    await db.extras.put({ id: 'e', name: 'Candles', qty: 1, addedAt: 1 });
    await saveSettings({ ...(await getSettings()), shoppingDay: 3, setupDone: true });
    const json = await exportJson();
    await resetAll();
    expect(await db.items.count()).toBe(0);
    await importJson(json);
    expect((await db.items.toArray())[0]).toMatchObject({ name: 'Apples', level: 'low' });
    expect(await db.extras.count()).toBe(1);
    expect(await getSettings()).toMatchObject({ shoppingDay: 3, setupDone: true });
  });

  it('rejects files that are not backups', async () => {
    await expect(importJson('{"foo":1}')).rejects.toThrow('Not a Home Stock backup');
  });
});

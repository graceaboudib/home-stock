import Dexie, { type Table } from 'dexie';
import type { Item, Extra, WeeklyStatus, StockEvent, Settings, Change } from './logic/types';
import { weeklyId } from './logic/list';

class HomeStockDB extends Dexie {
  items!: Table<Item, string>;
  extras!: Table<Extra, string>;
  weekly!: Table<WeeklyStatus, string>;
  events!: Table<StockEvent, string>;
  settings!: Table<Settings, string>;
  constructor() {
    super('home-stock');
    this.version(1).stores({
      items: 'id', extras: 'id', weekly: 'id, itemId, week', events: 'id, itemId, at', settings: 'id',
    });
  }
}

export const db = new HomeStockDB();

export const DEFAULT_CATEGORIES = ['Bathroom', 'Kitchen', 'Cleaning', 'Fridge', 'Fruit & veg', 'Pantry', 'Other'];
export const defaultSettings = (): Settings => ({
  id: 'settings', shoppingDay: 6, stores: ['Supermarket', 'Pharmacy'],
  categories: [...DEFAULT_CATEGORIES], setupDone: false,
});

export async function getSettings(): Promise<Settings> {
  return (await db.settings.get('settings')) ?? defaultSettings();
}
export const saveSettings = (s: Settings) => db.settings.put(s);

/** Apply a set of writes in one transaction. */
export function applyChange(c: Change) {
  return db.transaction('rw', [db.items, db.extras, db.weekly, db.events], async () => {
    if (c.items?.length) await db.items.bulkPut(c.items);
    if (c.weekly?.length) await db.weekly.bulkPut(c.weekly);
    if (c.weeklyDelete?.length) await db.weekly.bulkDelete(c.weeklyDelete);
    if (c.extras?.length) await db.extras.bulkPut(c.extras);
    if (c.extraDelete?.length) await db.extras.bulkDelete(c.extraDelete);
    if (c.events?.length) await db.events.bulkPut(c.events);
    if (c.eventDelete?.length) await db.events.bulkDelete(c.eventDelete);
  });
}

/** Rule 3: on open, give each weekly staple a "pending" entry for this week. */
export async function ensureWeekly(week: string) {
  const items = await db.items.filter(i => i.weekly && !i.archived).toArray();
  const have = new Set((await db.weekly.where('week').equals(week).toArray()).map(w => w.itemId));
  const add = items.filter(i => !have.has(i.id))
    .map(i => ({ id: weeklyId(i.id, week), itemId: i.id, week, status: 'pending' as const }));
  if (add.length) await db.weekly.bulkPut(add);
}

export async function deleteItem(id: string) {
  await db.transaction('rw', [db.items, db.weekly], async () => {
    await db.items.delete(id);
    await db.weekly.where('itemId').equals(id).delete();
  });
}

const TABLES = ['items', 'extras', 'weekly', 'events', 'settings'] as const;

export async function exportJson(): Promise<string> {
  const data: Record<string, unknown> = { app: 'home-stock', version: 1, exportedAt: new Date().toISOString() };
  for (const t of TABLES) data[t] = await db.table(t).toArray();
  return JSON.stringify(data, null, 1);
}

export async function importJson(text: string) {
  const data = JSON.parse(text);
  if (data?.app !== 'home-stock' || !Array.isArray(data.items)) throw new Error('Not a Home Stock backup file');
  await db.transaction('rw', TABLES.map(t => db.table(t)), async () => {
    for (const t of TABLES) {
      await db.table(t).clear();
      if (Array.isArray(data[t])) await db.table(t).bulkPut(data[t]);
    }
  });
}

export async function resetAll() {
  await db.transaction('rw', TABLES.map(t => db.table(t)), async () => {
    for (const t of TABLES) await db.table(t).clear();
  });
}

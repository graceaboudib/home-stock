import type {
  Item, Extra, WeeklyStatus, StockEvent, EventType, Level, ListRow, Reason, Mutation,
} from './types';

export const uid = () => crypto.randomUUID();

export const defaultReorderPoint = (target: number) => Math.floor(target / 2);
export const DEFAULT_USE_THRESHOLD = 75;

/** Percent fields, defaulted for items saved before percent items existed. */
export const usedOf = (i: Item) => i.used ?? 0;
export const thresholdOf = (i: Item) => i.useThreshold ?? DEFAULT_USE_THRESHOLD;
const clampPct = (n: number) => Math.min(100, Math.max(0, Math.round(n)));

export function newItem(p: Partial<Item> & Pick<Item, 'name' | 'kind'>): Item {
  const target = p.target ?? 2;
  return {
    id: uid(), category: 'Other', onHand: target, target,
    reorderPoint: defaultReorderPoint(target), level: 'plenty', buyQty: 1,
    used: 0, useThreshold: DEFAULT_USE_THRESHOLD,
    weekly: false, archived: false, store: '', unit: '',
    ...p,
  };
}

const pad = (n: number) => String(n).padStart(2, '0');
const isoDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** Local date (YYYY-MM-DD) of the most recent shopping day on or before `today`. */
export function weekKey(today: Date, shoppingDay: number): string {
  const d = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  d.setDate(d.getDate() - ((d.getDay() - shoppingDay + 7) % 7));
  return isoDate(d);
}

export const weeklyId = (itemId: string, week: string) => `${itemId}|${week}`;

/** How many of a tracked item to buy because stock is low, and why (0 = not low). */
function lowNeed(i: Item): { qty: number; reason?: Reason } {
  if (i.kind === 'counted') {
    const qty = i.target - i.onHand;
    return i.onHand <= i.reorderPoint && qty > 0 ? { qty, reason: 'low' } : { qty: 0 };
  }
  if (i.kind === 'percent') {
    return usedOf(i) >= thresholdOf(i) ? { qty: Math.max(1, i.buyQty), reason: 'low' } : { qty: 0 };
  }
  return i.level === 'plenty' ? { qty: 0 } : { qty: Math.max(1, i.buyQty), reason: i.level };
}

export function isWeeklyDue(i: Item, weekly: WeeklyStatus[] | Map<string, WeeklyStatus>, week: string) {
  if (!i.weekly) return false;
  const id = weeklyId(i.id, week);
  const st = weekly instanceof Map ? weekly.get(id) : weekly.find(w => w.id === id);
  return !st || st.status === 'pending';
}

/** The shopping list, worked out from stock. Never stored. */
export function deriveList(
  items: Item[], weekly: WeeklyStatus[], extras: Extra[], week: string,
  overrides: Record<string, number>,
): ListRow[] {
  const wk = new Map(weekly.map(w => [w.id, w]));
  const rows: ListRow[] = [];
  for (const i of items) {
    if (i.archived) continue;
    const low = lowNeed(i);
    const reasons: Reason[] = low.reason ? [low.reason] : [];
    let qty = low.qty;
    if (isWeeklyDue(i, wk, week)) {
      reasons.push('weekly');
      qty = Math.max(qty, Math.max(1, i.buyQty));
    }
    if (!reasons.length) continue;
    const key = `item:${i.id}`;
    rows.push({
      key, itemId: i.id, name: i.name, qty: overrides[key] ?? qty, reasons,
      store: i.store ?? '', category: i.category, unit: i.unit,
    });
  }
  for (const e of extras) {
    const key = `extra:${e.id}`;
    rows.push({
      key, extraId: e.id, name: e.name, qty: overrides[key] ?? e.qty, reasons: ['extra'],
      store: '', category: 'Extras',
    });
  }
  const storeOrder = (s: string) => (s ? `0${s.toLowerCase()}` : '1');
  return rows.sort((a, b) =>
    storeOrder(a.store).localeCompare(storeOrder(b.store)) ||
    a.category.localeCompare(b.category) ||
    a.name.localeCompare(b.name));
}

function event(itemId: string, type: EventType, delta: number, at: number): StockEvent {
  return { id: uid(), itemId, type, delta, at };
}

function itemChange(prev: Item, next: Item, ev: StockEvent): Mutation {
  return {
    apply: { items: [next], events: [ev] },
    undo: { items: [prev], eventDelete: [ev.id] },
  };
}

/** "Opened a new one": one fewer in the cupboard. Null when already at 0. */
export function applyOpen(item: Item, now: number): Mutation | null {
  if (item.onHand <= 0) return null;
  return itemChange(item, { ...item, onHand: item.onHand - 1 }, event(item.id, 'opened', -1, now));
}

export function applySetCount(item: Item, count: number, now: number): Mutation {
  const n = Math.max(0, Math.floor(count));
  return itemChange(item, { ...item, onHand: n }, event(item.id, 'adjusted', n - item.onHand, now));
}

export function applySetLevel(item: Item, level: Level, now: number): Mutation {
  return itemChange(item, { ...item, level }, event(item.id, 'level', 0, now));
}

/** Set how much of the open pack is used (percent items). */
export function applySetUsed(item: Item, pct: number, now: number): Mutation {
  const used = clampPct(pct);
  return itemChange(item, { ...item, used }, event(item.id, 'used', used - usedOf(item), now));
}

export function applySkip(itemId: string, week: string, prev: WeeklyStatus | undefined): Mutation {
  const id = weeklyId(itemId, week);
  return {
    apply: { weekly: [{ id, itemId, week, status: 'skipped' }] },
    undo: prev ? { weekly: [prev] } : { weeklyDelete: [id] },
  };
}

/** Tick a list row as bought. `qty` is what was actually bought. */
export function applyTick(
  row: ListRow, qty: number, item: Item | undefined, extra: Extra | undefined,
  week: string, now: number, prevWeekly?: WeeklyStatus,
): Mutation {
  if (extra) return { apply: { extraDelete: [extra.id] }, undo: { extras: [extra] } };
  if (!item) return { apply: {}, undo: {} };
  const n = Math.max(0, Math.floor(qty));
  const next: Item = item.kind === 'counted' ? { ...item, onHand: item.onHand + n }
    : item.kind === 'percent' ? { ...item, used: 0 }
    : { ...item, level: 'plenty' };
  const m = itemChange(item, next, event(item.id, 'restocked', item.kind === 'counted' ? n : 0, now));
  if (row.reasons.includes('weekly')) {
    const id = weeklyId(item.id, week);
    m.apply.weekly = [{ id, itemId: item.id, week, status: 'bought' }];
    if (prevWeekly) m.undo.weekly = [prevWeekly];
    else m.undo.weeklyDelete = [id];
  }
  return m;
}

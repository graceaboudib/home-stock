import { describe, it, expect } from 'vitest';
import type { Item, Extra, WeeklyStatus, Change } from './types';
import {
  deriveList, weekKey, applyOpen, applySetCount, applySetLevel, applyTick, applySkip,
  defaultReorderPoint, newItem, applySetUsed,
} from './list';

const SAT = 6;
const today = new Date(2026, 11, 19); // Sat 19 Dec 2026
const WEEK = weekKey(today, SAT);

/** Tiny in-memory store that applies Change sets, so tests read like app usage. */
function store(items: Item[], extras: Extra[] = [], weekly: WeeklyStatus[] = []) {
  const s = {
    items: new Map(items.map(i => [i.id, i])),
    extras: new Map(extras.map(e => [e.id, e])),
    weekly: new Map(weekly.map(w => [w.id, w])),
    run(c: Change) {
      c.items?.forEach(i => s.items.set(i.id, i));
      c.weekly?.forEach(w => s.weekly.set(w.id, w));
      c.weeklyDelete?.forEach(id => s.weekly.delete(id));
      c.extras?.forEach(e => s.extras.set(e.id, e));
      c.extraDelete?.forEach(id => s.extras.delete(id));
    },
    list(over: Record<string, number> = {}) {
      return deriveList([...s.items.values()], [...s.weekly.values()], [...s.extras.values()], WEEK, over);
    },
    item(id: string) { return s.items.get(id)!; },
  };
  return s;
}

const toothpaste = newItem({ id: 't', name: 'Toothpaste', kind: 'counted', target: 4, reorderPoint: 2, onHand: 4, store: 'Pharmacy' });
const apples = newItem({ id: 'a', name: 'Apples', kind: 'level', level: 'plenty', buyQty: 1, store: 'Supermarket' });
const salad = newItem({ id: 's', name: 'Salad', kind: 'level', level: 'plenty', buyQty: 2, weekly: true });

describe('defaults', () => {
  it('reorder point is half the target rounded down', () => {
    expect(defaultReorderPoint(4)).toBe(2);
    expect(defaultReorderPoint(5)).toBe(2);
    expect(defaultReorderPoint(1)).toBe(0);
  });
});

describe('weekKey', () => {
  it('is the most recent shopping day on or before today', () => {
    expect(weekKey(new Date(2026, 11, 19), SAT)).toBe('2026-12-19');
    expect(weekKey(new Date(2026, 11, 24), SAT)).toBe('2026-12-19');
    expect(weekKey(new Date(2026, 11, 18), SAT)).toBe('2026-12-12');
  });
});

describe('counted items', () => {
  it('toothpaste: −1 twice puts it on the list as Buy 2', () => {
    const s = store([toothpaste]);
    s.run(applyOpen(s.item('t'), 1)!.apply);
    expect(s.list()).toHaveLength(0); // 3 > reorder point 2
    s.run(applyOpen(s.item('t'), 2)!.apply);
    const list = s.list();
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ itemId: 't', qty: 2, reasons: ['low'], store: 'Pharmacy' });
  });

  it('ticking restocks to target and removes it from the list', () => {
    const s = store([{ ...toothpaste, onHand: 2 }]);
    const row = s.list()[0];
    s.run(applyTick(row, row.qty, s.item('t'), undefined, WEEK, 1).apply);
    expect(s.item('t').onHand).toBe(4);
    expect(s.list()).toHaveLength(0);
  });

  it('never goes below 0', () => {
    const s = store([{ ...toothpaste, onHand: 0 }]);
    expect(applyOpen(s.item('t'), 1)).toBeNull();
  });

  it('opening logs an event and can be undone', () => {
    const s = store([toothpaste]);
    const m = applyOpen(s.item('t'), 1)!;
    expect(m.apply.events?.[0]).toMatchObject({ itemId: 't', type: 'opened', delta: -1 });
    s.run(m.apply);
    expect(s.item('t').onHand).toBe(3);
    s.run(m.undo);
    expect(s.item('t').onHand).toBe(4);
    expect(m.undo.eventDelete).toEqual([m.apply.events![0].id]);
  });

  it('setting an exact count is logged as adjusted and updates the list', () => {
    const s = store([toothpaste]);
    const m = applySetCount(s.item('t'), 1, 1);
    expect(m.apply.events?.[0]).toMatchObject({ type: 'adjusted', delta: -3 });
    s.run(m.apply);
    expect(s.list()[0]).toMatchObject({ qty: 3 });
  });

  it('edited quantity is used for the restock', () => {
    const s = store([{ ...toothpaste, onHand: 1 }]);
    const row = s.list({ 'item:t': 5 })[0];
    expect(row.qty).toBe(5);
    s.run(applyTick(row, row.qty, s.item('t'), undefined, WEEK, 1).apply);
    expect(s.item('t').onHand).toBe(6);
  });
});

describe('level items', () => {
  it('Low puts apples on the list; ticking sets them back to Plenty', () => {
    const s = store([apples]);
    s.run(applySetLevel(s.item('a'), 'low', 1).apply);
    const row = s.list()[0];
    expect(row).toMatchObject({ itemId: 'a', qty: 1, reasons: ['low'] });
    s.run(applyTick(row, row.qty, s.item('a'), undefined, WEEK, 1).apply);
    expect(s.item('a').level).toBe('plenty');
    expect(s.list()).toHaveLength(0);
  });

  it('Out shows reason out; Plenty takes it off', () => {
    const s = store([apples]);
    s.run(applySetLevel(s.item('a'), 'out', 1).apply);
    expect(s.list()[0].reasons).toEqual(['out']);
    s.run(applySetLevel(s.item('a'), 'plenty', 1).apply);
    expect(s.list()).toHaveLength(0);
  });
});

describe('weekly staples', () => {
  it('appear every week without action', () => {
    const s = store([salad]);
    expect(s.list()[0]).toMatchObject({ itemId: 's', qty: 2, reasons: ['weekly'] });
  });

  it('skipping removes it for this week only', () => {
    const s = store([salad]);
    s.run(applySkip('s', WEEK, undefined).apply);
    expect(s.list()).toHaveLength(0);
    const nextWeek = deriveList([salad], [...s.weekly.values()], [], '2026-12-26', {});
    expect(nextWeek).toHaveLength(1);
  });

  it('a pending entry still shows', () => {
    const s = store([salad], [], [{ id: `s|${WEEK}`, itemId: 's', week: WEEK, status: 'pending' }]);
    expect(s.list()).toHaveLength(1);
  });

  it('ticking marks bought for this week', () => {
    const s = store([salad]);
    const row = s.list()[0];
    s.run(applyTick(row, row.qty, s.item('s'), undefined, WEEK, 1).apply);
    expect(s.weekly.get(`s|${WEEK}`)?.status).toBe('bought');
    expect(s.list()).toHaveLength(0);
  });

  it('low and weekly together show as one row with the larger quantity', () => {
    const milk = newItem({ id: 'm', name: 'Milk', kind: 'counted', target: 6, reorderPoint: 2, onHand: 1, weekly: true, buyQty: 2 });
    const s = store([milk]);
    const list = s.list();
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ qty: 5, reasons: ['low', 'weekly'] });
    s.run(applyTick(list[0], 5, s.item('m'), undefined, WEEK, 1).apply);
    expect(s.item('m').onHand).toBe(6);
    expect(s.list()).toHaveLength(0);
  });
});

describe('extras', () => {
  it('appear and disappear when ticked, without creating an item', () => {
    const candles: Extra = { id: 'x', name: 'Birthday candles', qty: 1, addedAt: 1 };
    const s = store([], [candles]);
    const row = s.list()[0];
    expect(row).toMatchObject({ extraId: 'x', name: 'Birthday candles', reasons: ['extra'] });
    s.run(applyTick(row, 1, undefined, candles, WEEK, 1).apply);
    expect(s.list()).toHaveLength(0);
    expect(s.items.size).toBe(0);
  });
});

describe('untick', () => {
  it('reverses a restock, level reset and weekly status', () => {
    const milk = newItem({ id: 'm', name: 'Milk', kind: 'counted', target: 4, reorderPoint: 2, onHand: 1, weekly: true });
    const s = store([milk, { ...apples, level: 'out' }]);
    const [rowA, rowM] = s.list();
    const tA = applyTick(rowA, rowA.qty, s.item('a'), undefined, WEEK, 1);
    const tM = applyTick(rowM, rowM.qty, s.item('m'), undefined, WEEK, 1);
    s.run(tA.apply); s.run(tM.apply);
    expect(s.list()).toHaveLength(0);
    s.run(tA.undo); s.run(tM.undo);
    expect(s.item('a').level).toBe('out');
    expect(s.item('m').onHand).toBe(1);
    expect(s.weekly.has(`m|${WEEK}`)).toBe(false);
    expect(s.list()).toHaveLength(2);
  });
});

describe('archived', () => {
  it('archived items never appear on the list', () => {
    const s = store([{ ...toothpaste, onHand: 0, archived: true }]);
    expect(s.list()).toHaveLength(0);
  });
});

describe('percent items', () => {
  const cotton = newItem({ id: 'c', name: 'Cotton', kind: 'percent', store: 'Pharmacy' });

  it('defaults to 0% used and a 75% threshold', () => {
    expect(cotton).toMatchObject({ used: 0, useThreshold: 75, buyQty: 1 });
  });

  it('goes on the list at 75% used, not before', () => {
    const s = store([{ ...cotton, used: 70 }]);
    expect(s.list()).toHaveLength(0);
    s.run(applySetUsed(s.item('c'), 75, 1).apply);
    expect(s.list()).toHaveLength(1);
    expect(s.list()[0]).toMatchObject({ itemId: 'c', qty: 1, reasons: ['low'], store: 'Pharmacy' });
  });

  it('respects a custom threshold and buy quantity', () => {
    const s = store([{ ...cotton, used: 50, useThreshold: 50, buyQty: 2 }]);
    expect(s.list()[0]).toMatchObject({ qty: 2 });
  });

  it('setting usage clamps and rounds, logs a used event and can be undone', () => {
    const s = store([{ ...cotton, used: 20 }]);
    const m = applySetUsed(s.item('c'), 140, 1);
    expect(m.apply.events?.[0]).toMatchObject({ itemId: 'c', type: 'used', delta: 80 });
    s.run(m.apply);
    expect(s.item('c').used).toBe(100);
    s.run(m.undo);
    expect(s.item('c').used).toBe(20);
    expect(applySetUsed(s.item('c'), -5, 1).apply.items![0].used).toBe(0);
    expect(applySetUsed(s.item('c'), 33.4, 1).apply.items![0].used).toBe(33);
  });

  it('ticking resets it to 0% used; unticking restores it', () => {
    const s = store([{ ...cotton, used: 80 }]);
    const row = s.list()[0];
    const t = applyTick(row, row.qty, s.item('c'), undefined, WEEK, 1);
    expect(t.apply.events?.[0]).toMatchObject({ type: 'restocked' });
    s.run(t.apply);
    expect(s.item('c').used).toBe(0);
    expect(s.list()).toHaveLength(0);
    s.run(t.undo);
    expect(s.item('c').used).toBe(80);
  });

  it('weekly and over threshold show as one row with the larger quantity', () => {
    const s = store([{ ...cotton, used: 90, buyQty: 3, weekly: true }]);
    const list = s.list();
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ qty: 3, reasons: ['low', 'weekly'] });
  });

  it('an item saved before this feature (no used/threshold) counts as 0% / 75%', () => {
    const { used: _u, useThreshold: _t, ...legacy } = { ...cotton };
    const s = store([legacy as Item]);
    expect(s.list()).toHaveLength(0);
    s.run(applySetUsed(s.item('c'), 75, 1).apply);
    expect(s.list()).toHaveLength(1);
  });
});

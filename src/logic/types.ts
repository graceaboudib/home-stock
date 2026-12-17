export type Kind = 'counted' | 'level' | 'percent';
export type Level = 'plenty' | 'low' | 'out';

export interface Item {
  id: string;
  name: string;
  category: string;
  kind: Kind;
  onHand: number;       // counted only
  target: number;       // counted only
  reorderPoint: number; // counted only
  level: Level;         // level only
  used: number;        // percent only: % of the open pack used (0–100)
  useThreshold: number; // percent only: goes on the list at this % used
  buyQty: number;       // level, percent + weekly
  weekly: boolean;
  store?: string;
  unit?: string;
  archived: boolean;
}

export interface Extra { id: string; name: string; qty: number; addedAt: number; }

export type WeekStatus = 'pending' | 'bought' | 'skipped';
export interface WeeklyStatus { id: string; itemId: string; week: string; status: WeekStatus; }

export type EventType = 'opened' | 'restocked' | 'adjusted' | 'level' | 'used';
export interface StockEvent { id: string; itemId: string; type: EventType; delta: number; at: number; }

export interface Settings {
  id: 'settings';
  shoppingDay: number; // 0 = Sunday … 6 = Saturday
  stores: string[];
  categories: string[];
  setupDone: boolean;
}

export type Reason = 'low' | 'out' | 'weekly' | 'extra';

export interface ListRow {
  key: string;          // 'item:<id>' or 'extra:<id>'
  itemId?: string;
  extraId?: string;
  name: string;
  qty: number;
  reasons: Reason[];
  store: string;
  category: string;
  unit?: string;
}

/** A set of writes. Every mutation carries the writes that apply it and the writes that undo it. */
export interface Change {
  items?: Item[];
  weekly?: WeeklyStatus[];
  weeklyDelete?: string[];
  extras?: Extra[];
  extraDelete?: string[];
  events?: StockEvent[];
  eventDelete?: string[];
}
export interface Mutation { apply: Change; undo: Change; }

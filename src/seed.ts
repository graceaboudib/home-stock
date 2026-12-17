import type { Kind } from './logic/types';

export interface SeedItem {
  name: string; category: string; kind: Kind; qty: number; // target (counted) or buy quantity (level, percent)
  store: string; unit: string; weekly?: boolean;
}

const S = 'Supermarket', P = 'Pharmacy';
const c = (name: string, category: string, qty: number, unit: string, store = S): SeedItem =>
  ({ name, category, kind: 'counted', qty, store, unit });
const l = (name: string, category: string, unit: string, weekly = false, qty = 1): SeedItem =>
  ({ name, category, kind: 'level', qty, store: S, unit, weekly });
/** Long-lasting items tracked by % of the open pack used. */
const p = (name: string, category: string, unit: string, store = S): SeedItem =>
  ({ name, category, kind: 'percent', qty: 1, store, unit });

export const SEED: SeedItem[] = [
  c('Toothpaste', 'Bathroom', 4, 'tube', P),
  c('Shampoo', 'Bathroom', 2, 'bottle', P),
  c('Conditioner', 'Bathroom', 2, 'bottle', P),
  c('Shower gel', 'Bathroom', 3, 'bottle', P),
  c('Hand soap', 'Bathroom', 3, 'bottle'),
  c('Deodorant', 'Bathroom', 2, 'can', P),
  c('Toilet paper', 'Bathroom', 12, 'roll'),
  c('Tissues', 'Bathroom', 4, 'box'),
  c('Razors', 'Bathroom', 2, 'pack', P),
  p('Cotton pads', 'Bathroom', 'pack', P),
  p('Cotton buds', 'Bathroom', 'pack', P),
  c('Dental floss', 'Bathroom', 2, 'pack', P),
  p('Washing-up liquid', 'Kitchen', 'bottle'),
  p('Dishwasher tablets', 'Kitchen', 'pack'),
  c('Kitchen roll', 'Kitchen', 4, 'roll'),
  c('Bin bags', 'Kitchen', 2, 'roll'),
  c('Sponges', 'Kitchen', 2, 'pack'),
  c('Aluminium foil', 'Kitchen', 1, 'roll'),
  c('Cling film', 'Kitchen', 1, 'roll'),
  p('Laundry detergent', 'Cleaning', 'bottle'),
  c('Fabric softener', 'Cleaning', 1, 'bottle'),
  c('Surface spray', 'Cleaning', 2, 'bottle'),
  c('Bleach', 'Cleaning', 1, 'bottle'),
  c('Pasta', 'Pantry', 4, 'pack'),
  p('Rice', 'Pantry', 'bag'),
  c('Tinned tomatoes', 'Pantry', 6, 'tin'),
  c('Tinned tuna', 'Pantry', 6, 'tin'),
  c('Coffee', 'Pantry', 2, 'pack'),
  c('Tea', 'Pantry', 2, 'box'),
  p('Olive oil', 'Pantry', 'bottle'),
  c('Cereal', 'Pantry', 2, 'box'),
  p('Sugar', 'Pantry', 'bag'),
  p('Flour', 'Pantry', 'bag'),
  p('Salt', 'Pantry', 'pack'),
  p('Black pepper', 'Pantry', 'jar'),
  p('Spices', 'Pantry', 'jar'),
  l('Bread', 'Pantry', 'loaf', true),
  l('Milk', 'Fridge', 'carton', true, 2),
  l('Ready-made salads', 'Fridge', 'pack', true, 2),
  l('Eggs', 'Fridge', 'box'),
  l('Cheese', 'Fridge', 'pack'),
  l('Butter', 'Fridge', 'pack'),
  l('Yogurt', 'Fridge', 'pack'),
  l('Ham', 'Fridge', 'pack'),
  l('Chicken', 'Fridge', 'pack'),
  l('Minced meat', 'Fridge', 'pack'),
  l('Apples', 'Fruit & veg', 'bag'),
  l('Bananas', 'Fruit & veg', 'bunch'),
  l('Tomatoes', 'Fruit & veg', 'pack'),
  l('Onions', 'Fruit & veg', 'bag'),
  l('Potatoes', 'Fruit & veg', 'bag'),
  l('Lettuce', 'Fruit & veg', 'head'),
];

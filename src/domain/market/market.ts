import { isoDate, parts, sameMonth, shiftMonth, type IsoDate } from '../calendar/dates';
import { cleanText } from '../account/credentials';
import { sumFlow, type Movement, type MovementDraft } from '../money/ledger';
import { newestFirst } from '../money/overview';
import { PATTERNS } from '../shared/patterns';
import type { ErrorCode, Issues } from '../shared/result';

export const AISLES = ['fresh', 'dairy', 'meat', 'pantry', 'cleaning', 'other'] as const;
export const MAX_THING = 40, MAX_QUANTITY = 20, MAX_THINGS = 300;

export type Aisle = (typeof AISLES)[number];
export type ThingDraft = { name: string; quantity: string; aisle: Aisle };
export type Thing = ThingDraft & { id: string; addedBy: string | null; got: boolean };
export type Market = { things: Thing[]; budget: number };
export type Purchase = Pick<MovementDraft, 'amount' | 'source' | 'movedOn'>;

const HINTS: [Aisle, RegExp][] = [
  ['cleaning', /jabon|papel|cloro|detergente|ch?ampu|shampoo|dental|esponja|suavizante|servilleta|bolsas?\b|trapo/],
  ['fresh', /banan|platano|tomate|cebolla|papas?\b|aguacate|limon|mango|fresa|manzana|naranja|zanahoria|lechuga|fruta|verdura|cilantro|ajos?\b/],
  ['dairy', /leche|queso|yogur|huevo|mantequilla|crema/],
  ['meat', /pollo|carne|pescado|cerdo|jamon|salchicha/],
  ['pantry', /arroz|pan\b|cafe|azucar|sal\b|aceite|pasta|atun|harina|lenteja|frijol|avena|galleta|arepa|chocolate/],
];
const USUAL = ['Leche', 'Huevos', 'Pan', 'Arroz', 'Café', 'Queso', 'Jabón', 'Papel higiénico', 'Atún', 'Tomates', 'Pollo', 'Aceite'];

export const isAisle = (value: unknown): value is Aisle => AISLES.includes(value as Aisle);

const fold = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const isListed = (name: string, things: Pick<Thing, 'name'>[]) => things.some((thing) => fold(thing.name) === fold(name));

export const guessAisle = (name: string): Aisle => HINTS.find(([, words]) => words.test(fold(name)))?.[0] ?? 'other';

export const cleanThing = ({ name, quantity, aisle }: ThingDraft): ThingDraft => ({ name: capital(cleanText(name, MAX_THING)), quantity: cleanText(quantity, MAX_QUANTITY), aisle });

// «leche, 2» y «arroz x 2 kilos» se parten en el nombre y la cantidad.
export function readThing(text: string): ThingDraft {
  const clean = cleanText(text, MAX_THING), found = PATTERNS.quantity.exec(clean), name = found?.[1] ?? clean;
  return cleanThing({ name, quantity: found?.[2] ?? '', aisle: guessAisle(name) });
}

function nameIssue(name: string, others: Pick<Thing, 'name'>[]): ErrorCode | null {
  if (!name) return 'thing_required';
  if (!PATTERNS.label.test(name)) return 'label_invalid';
  return isListed(name, others) ? 'thing_listed' : null;
}

export const checkWant = (text: string, things: Thing[]): Issues => ({ want: nameIssue(readThing(text).name, things) });

export function checkThing(draft: ThingDraft, others: Thing[]): Issues {
  const { name, quantity } = cleanThing(draft);
  return { name: nameIssue(name, others), quantity: !quantity || PATTERNS.label.test(quantity) ? null : 'quantity_invalid' };
}

export const usualThings = (things: Thing[]) => USUAL.filter((usual) => !things.some(({ name }) => fold(name).startsWith(fold(usual))));
export const missingThings = (things: Thing[]) => things.filter((thing) => !thing.got);
export const byAisle = (things: Thing[]) => AISLES.map((aisle) => ({ aisle, things: things.filter((thing) => thing.aisle === aisle) })).filter((group) => group.things.length);

export const purchaseDraft = (purchase: Purchase): MovementDraft => ({ ...purchase, name: 'Mercado', icon: 'mercado', flow: 'out', billId: null, dueOn: null, goalId: null });

export function marketSpending(movements: Movement[], budget: number, date: IsoDate) {
  const { year, month } = parts(date), last = shiftMonth(year, month, -1), lastMonth = isoDate(last.year, last.month, 1);
  const purchases = newestFirst(movements.filter((m) => m.icon === 'mercado' && m.flow === 'out' && !m.toGoal)), of = (day: IsoDate) => sumFlow(purchases.filter((m) => sameMonth(m.movedOn, day)), 'out'), spent = of(date);
  return { purchases, spent, before: of(lastMonth), lastMonth, left: budget ? budget - spent : null, part: budget ? Math.min(1, spent / budget) : 0 };
}

import { clampMoney } from './money';

export type Seat = 1 | 2;
export type SplitMode = 'half' | 'proportional' | 'custom';
export type MonthPlan = { homeAmount: number; savingAmount: number; splitMode: SplitMode; splitPercent: number };
export type Incomes = Record<Seat, number | null>;
export type MonthSplit = { income: number; leftover: number; missing: number; percent: Record<Seat, number>; share: Record<Seat, number> };

export function isValidPlan({ homeAmount, savingAmount, splitMode, splitPercent }: MonthPlan) {
  return clampMoney(homeAmount) === homeAmount && clampMoney(savingAmount) === savingAmount
    && ['half', 'proportional', 'custom'].includes(splitMode) && Number.isInteger(splitPercent) && splitPercent >= 0 && splitPercent <= 100;
}

export const hasFund = ({ homeAmount, savingAmount }: MonthPlan) => homeAmount > 0 || savingAmount > 0;

function firstPercent({ splitMode, splitPercent }: MonthPlan, incomes: Incomes, income: number) {
  if (incomes[2] === null) return 100;
  if (incomes[1] === null) return 0;
  return { half: 50, proportional: income ? Math.round((incomes[1] * 100) / income) : 50, custom: splitPercent }[splitMode];
}

export function splitMonth(plan: MonthPlan, incomes: Incomes): MonthSplit {
  const income = (incomes[1] ?? 0) + (incomes[2] ?? 0);
  const free = income - plan.homeAmount - plan.savingAmount, leftover = Math.max(0, free), fund = hasFund(plan), first = firstPercent(fund ? plan : { ...plan, splitMode: 'proportional' }, incomes, income);
  // La segunda parte es lo que falta para completar, así el redondeo nunca crea ni pierde pesos.
  const share = fund ? Math.round((leftover * first) / 100) : incomes[1] ?? 0;
  return { income, leftover, missing: Math.max(0, -free), percent: { 1: first, 2: 100 - first }, share: { 1: share, 2: leftover - share } };
}

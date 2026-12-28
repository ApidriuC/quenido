import { isValidMoney } from '../money/money';
import { labelIssue } from '../shared/label';
import type { Issues } from '../shared/result';

export const ACCESSORIES = ['nada', 'playa', 'nieve', 'moto', 'carro', 'casa', 'grado', 'boda', 'fiesta', 'bebe', 'mascota', 'musica'] as const;
export const GOAL_COLORS = ['#ffd63d', '#ff8a75', '#8fb0ff', '#6fdcbb', '#c9a2ff', '#ff9cc3'] as const;

export type Accessory = (typeof ACCESSORIES)[number];
export type GoalDraft = { name: string; target: number; saved: number; monthly: number; accessory: Accessory; color: string };
export type Goal = GoalDraft & { id: string };

export const isAccessory = (value: unknown): value is Accessory => ACCESSORIES.includes(value as Accessory);
export const goalPercent = ({ saved, target }: Pick<GoalDraft, 'saved' | 'target'>) => Math.min(100, Math.floor((saved / Math.max(1, target)) * 100));
export const totalSaved = (goals: Goal[]) => goals.reduce((total, goal) => total + goal.saved, 0);

export const roomLeft = ({ saved, target }: Pick<GoalDraft, 'saved' | 'target'>) => Math.max(0, target - saved);
export const monthsLeft = (goal: GoalDraft) => (goal.monthly ? Math.ceil(roomLeft(goal) / goal.monthly) : null);
export const suggestedNow = (goal: GoalDraft, put: number) => Math.min(roomLeft(goal), Math.max(0, goal.monthly - put));

export function checkGoal({ name, target, saved, monthly }: GoalDraft): Issues {
  const over = (amount: number) => (isValidMoney(target) && amount > target ? 'saved_too_high' : null);
  return { name: labelIssue(name), target: isValidMoney(target) ? null : 'amount_required', saved: over(saved), monthly: over(monthly) };
}

// Solo viaja lo que la persona cambió, para no pisar lo que la pareja haya aportado mientras tanto.
export function goalChanges(old: GoalDraft, next: GoalDraft): Partial<GoalDraft> {
  return Object.fromEntries((['name', 'target', 'saved', 'monthly', 'accessory', 'color'] as const).filter((key) => old[key] !== next[key]).map((key) => [key, next[key]]));
}

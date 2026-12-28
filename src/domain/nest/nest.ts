import type { IsoDate } from '../calendar/dates';
import { splitMonth, type Incomes, type MonthPlan, type Seat } from '../money/split';
import { birthIssue, cleanPhone, cleanText, nameIssue, phoneIssue } from '../account/credentials';
import { PATTERNS } from '../shared/patterns';
import type { Issues } from '../shared/result';

export const BIRD_COLORS = ['azul', 'coral', 'amarillo', 'menta', 'lila', 'rosa', 'naranja', 'cafe'] as const;
export type BirdColor = (typeof BIRD_COLORS)[number];

export type Bird = { name: string; color: BirdColor };
export type Member = { userId: string; seat: Seat; bird: Bird; income: number; birthday: string | null };
export type Profile = { fullName: string; phone: string | null; birthDate: IsoDate | null; paydays: number[]; privacy: IsoDate | null };
export type Nest = { id: string; me: Member; partner: Member | null; plan: MonthPlan; profile: Profile };
export type Invite = { code: string; expiresAt: string };

export type ProfileForm = { fullName: string; birdName: string; birdColor: BirdColor; phone: string; birthDate: string; income: number; paydays: number[] };

export const isBirdColor = (value: unknown): value is BirdColor => BIRD_COLORS.includes(value as BirdColor);

export function cleanInvite(text: string): string {
  const plain = text.toUpperCase().replace(/[^0-9A-Z]/g, '');
  return (plain.length === 12 ? plain.replace(/^NID[O0]/, '') : plain).replace(/O/g, '0').replace(/[IL]/g, '1');
}

export const nestIncomes = ({ me, partner }: Pick<Nest, 'me' | 'partner'>): Incomes => ({ 1: partner?.income ?? null, 2: partner?.income ?? null, [me.seat]: me.income });

// Con un ingreso sin poner no se puede saber si alcanza, así que no se frena.
export function checkPlan(plan: MonthPlan, nest: Pick<Nest, 'me' | 'partner'>): Issues {
  const high = nest.me.income && nest.partner?.income && splitMonth(plan, nestIncomes(nest)).missing > 0;
  return { homeAmount: high && plan.homeAmount ? 'plan_too_high' : null, savingAmount: high && plan.savingAmount ? 'plan_too_high' : null };
}

export const cleanPaydays = (days: number[]) => [...new Set(days)].sort((a, b) => a - b).slice(0, 2);
export const payEach = (income: number, paydays: number[]) => Math.round(income / Math.max(1, paydays.length));
export function twicePaid([day]: number[]): number[] {
  if (!day) return [15, 30];
  return day > 15 ? [15, day] : [day, 30];
}

const birdIssue = (name: string) => (PATTERNS.label.test(cleanText(name, 24)) ? null : 'bird_required');
export const checkBird = (name: string): Issues => ({ birdName: birdIssue(name) });
export const checkInvite = (code: string): Issues => ({ invite: PATTERNS.invite.test(cleanInvite(code)) ? null : 'invite_incomplete' });
export const checkProfile = (form: ProfileForm, today: IsoDate): Issues => ({
  birdName: form.birdName ? birdIssue(form.birdName) : null,
  fullName: nameIssue(cleanText(form.fullName, 60)),
  phone: phoneIssue(cleanPhone(form.phone)),
  birthDate: form.birthDate ? birthIssue(form.birthDate, today) : null,
  secondPayday: form.paydays.length > 1 && form.paydays[0] === form.paydays[1] ? 'paydays_same' : null,
});

import { PATTERNS } from '../shared/patterns';

export const MAX_MONEY = 999_999_999;

export const formatMoney = (amount: number) =>
  `${amount < 0 ? '-' : ''}$${String(Math.abs(Math.round(amount))).replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`;

export const parseMoney = (text: string) => Number(text.replace(/\D/g, '').slice(0, 9)) || 0;
export const isValidMoney = (amount: number) => PATTERNS.money.test(String(amount));
export const clampMoney = (amount: number) => Math.min(MAX_MONEY, Math.max(0, Math.round(amount) || 0));

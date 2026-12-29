import { monthName } from '../../domain/calendar/dates';
import { formatMoney } from '../../domain/money/money';
import type { SpentOn, Tale } from '../../domain/money/tale';

export const SPENT: Record<SpentOn, { name: string; on: string; icon: string }> = {
  market: { name: 'Mercado', on: 'el mercado', icon: 'mercado' }, home: { name: 'Casa', on: 'la casa', icon: 'casa' }, bills: { name: 'Servicios', on: 'los servicios', icon: 'luz' },
  outings: { name: 'Salidas', on: 'las salidas', icon: 'cena' }, rides: { name: 'Transporte', on: 'el transporte', icon: 'bus' }, trips: { name: 'Viajes', on: 'los viajes', icon: 'avion' },
  health: { name: 'Salud', on: 'la salud', icon: 'salud' }, gifts: { name: 'Detalles', on: 'los detalles', icon: 'regalo' }, clothes: { name: 'Ropa', on: 'la ropa', icon: 'ropa' },
  pets: { name: 'Mascota', on: 'la mascota', icon: 'mascota' }, study: { name: 'Estudio', on: 'el estudio', icon: 'estudio' }, other: { name: 'Otros', on: 'otras cosas', icon: 'estrella' }, rest: { name: 'Lo demás', on: 'lo demás', icon: 'estrella' },
};

export const versus = (gap: number) => (gap ? `${formatMoney(Math.abs(gap))} ${gap < 0 ? 'menos' : 'más'}` : 'lo mismo');
export const monthBefore = ({ month }: Tale) => monthName(month === 1 ? 12 : month - 1);
export const monthAfter = ({ month }: Tale) => monthName(month === 12 ? 1 : month + 1);

export function shareText({ piles, spent }: Tale): string {
  const [top] = piles, share = top ? Math.round((top.amount / Math.max(1, spent)) * 100) : 0;
  if (!top) return '';
  return share >= 100 ? `Todo fue para ${SPENT[top.on].on}.` : `De cada $100 que gastamos, $${share} fueron para ${SPENT[top.on].on}.`;
}

export function savedText(tale: Tale): string {
  const { before, saved } = tale, last = monthBefore(tale);
  if (!saved) return before?.saved ? `En ${last} les pusimos ${formatMoney(before.saved)} del fondo.` : 'No les pusimos plata del fondo.';
  return before?.saved ? `${versus(saved - before.saved).replace(/^l/, 'L')} que en ${last}.` : 'Así se llena el nido.';
}

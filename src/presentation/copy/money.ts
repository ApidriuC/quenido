import { addDays, parts, shortDate, type IsoDate } from '../../domain/calendar/dates';
import type { Movement, Source } from '../../domain/money/ledger';
import { formatMoney } from '../../domain/money/money';
import type { BillState, Purse } from '../../domain/money/overview';
import type { Nest } from '../../domain/nest/nest';
import { countThings } from './market';
import { listed } from './words';

export const BILLS: Record<Source, { title: string; note: string }> = {
  shared: { title: 'Pagos del hogar', note: 'Salen del fondo y los ven los dos.' },
  own: { title: 'Mis pagos', note: 'Salen de lo mío y solo los veo yo.' },
};

export const nearDate = (date: IsoDate, now: IsoDate) =>
  date === now ? 'Hoy' : date === addDays(now, -1) ? 'Ayer' : parts(date).year === parts(now).year ? shortDate(date) : `${shortDate(date)} ${parts(date).year}`;

export function purseText({ base, carried, extra }: Purse, baseName: string): string {
  return listed([`${formatMoney(base)} ${baseName}`, ...(carried ? [`${formatMoney(carried)} del mes pasado`] : []), ...(extra ? [`${formatMoney(extra)} extra`] : [])]);
}

export const ownerName = (ownerId: string | null, { me, partner }: Nest) =>
  ownerId === me.userId ? me.bird.name : ownerId && ownerId === partner?.userId ? partner.bird.name : 'Alguien';

function paidFrom(payment: Movement, nest: Nest) {
  if (payment.source === 'shared') return 'del fondo';
  return payment.ownerId === nest.me.userId ? 'de lo mío' : `de lo de ${ownerName(payment.ownerId, nest)}`;
}

export function dueText({ dueOn, daysLeft, payment }: BillState, nest: Nest, now: IsoDate): string {
  if (payment) return `Pagado: ${nearDate(payment.movedOn, now).toLowerCase()}, ${paidFrom(payment, nest)}`;
  if (daysLeft < 0) return daysLeft === -1 ? 'Venció ayer' : `Venció hace ${-daysLeft} días`;
  if (daysLeft < 8) return ['Vence hoy', 'Vence mañana'][daysLeft] ?? `Vence en ${daysLeft} días`;
  return `Vence el ${shortDate(dueOn)}`;
}

export function movementNote(movement: Movement, nest: Nest): string {
  if (movement.dueOn) {
    if (movement.source === 'shared') return `${movement.household ? 'Pago del hogar' : 'Pago personal'}, ${ownerName(movement.ownerId, nest)}`;
    return movement.household ? 'Pago del hogar' : 'De mis pagos';
  }
  if (movement.things !== null) return [movement.things ? countThings(movement.things) : '', movement.source === 'shared' || movement.ownerId !== nest.me.userId ? ownerName(movement.ownerId, nest) : ''].filter(Boolean).join(', ');
  const extra = movement.toGoal ? 'Para un huevito' : movement.flow === 'in' ? 'Ingreso extra' : '';
  return movement.source === 'shared' ? [extra, ownerName(movement.ownerId, nest)].filter(Boolean).join(', ') : extra;
}

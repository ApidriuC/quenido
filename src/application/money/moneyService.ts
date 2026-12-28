import { daysInMonth, isoDate, parts, shiftMonth, today } from '../../domain/calendar/dates';
import { checkBill, checkMovement } from '../../domain/money/forms';
import type { BillDraft, MovementDraft } from '../../domain/money/ledger';
import { cleanLabel } from '../../domain/shared/label';
import { verdict, type Result } from '../../domain/shared/result';
import type { Clock, IdMaker, MoneyGateway } from '../ports';

type Dependencies = { money: MoneyGateway; ids: IdMaker; clock: Clock };

export function createMoneyService({ money, ids, clock }: Dependencies) {
  return {
    // Cada formulario pide su id al abrirse: si se reintenta por mala señal, no queda anotado dos veces.
    newId: () => ids.next(),
    load() {
      const { year, month } = parts(today(clock.now())), from = shiftMonth(year, month, -1);
      return money.load(isoDate(from.year, from.month, 1), isoDate(year, month, 1));
    },
    history(year: number, month: number) {
      const from = shiftMonth(year, month, -1);
      return money.movementsBetween(isoDate(from.year, from.month, 1), isoDate(year, month, daysInMonth(year, month)));
    },
    async saveMovement(id: string, draft: MovementDraft, isNew: boolean, most?: number): Promise<Result> {
      const valid = verdict(checkMovement(draft, today(clock.now()), most));
      if (!valid.ok) return valid;
      const clean = { ...draft, name: cleanLabel(draft.name) };
      return isNew ? money.addMovement(id, clean) : money.editMovement(id, clean);
    },
    removeMovement: (id: string) => money.removeMovement(id),
    async saveBill(id: string, draft: BillDraft, isNew: boolean): Promise<Result> {
      const valid = verdict(checkBill(draft));
      if (!valid.ok) return valid;
      const clean = { ...draft, name: cleanLabel(draft.name) };
      return isNew ? money.addBill(id, clean) : money.editBill(id, clean);
    },
    removeBill: (id: string) => money.removeBill(id),
  };
}

export type MoneyService = ReturnType<typeof createMoneyService>;

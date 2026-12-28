import { isRealDate, type IsoDate } from '../calendar/dates';
import { labelIssue } from '../shared/label';
import { PATTERNS } from '../shared/patterns';
import type { ErrorCode, Issues } from '../shared/result';
import type { BillDraft, MovementDraft } from './ledger';
import { isValidMoney } from './money';

const OLDEST = '2000-01-01';

const amountIssue = (amount: number, most = Infinity): ErrorCode | null => (!isValidMoney(amount) ? 'amount_required' : amount > most ? 'over_goal' : null);

export const checkMovement = ({ name, amount, movedOn }: MovementDraft, today: IsoDate, most?: number): Issues => ({
  amount: amountIssue(amount, most), name: labelIssue(name),
  movedOn: isRealDate(movedOn) && movedOn >= OLDEST && movedOn <= today ? null : 'date_future',
});

export const checkBill = ({ name, amount, dueDay }: BillDraft): Issues => ({
  name: labelIssue(name), amount: amountIssue(amount), dueDay: PATTERNS.day.test(String(dueDay)) ? null : 'day_required',
});

import { daysBetween, longDate, weekday, type IsoDate } from '../../domain/calendar/dates';
import type { DayMark, Decor, DecorBy, DecorId, Prize, StreakView } from '../../domain/streak/streak';
import { listed } from './words';

export const DECOR_WORDS: Record<DecorId, { name: string; the: string }> = {
  flores: { name: 'Flores', the: 'las flores' }, luces: { name: 'Lucecitas', the: 'las lucecitas' }, globo: { name: 'Globo', the: 'el globo' }, buzon: { name: 'Buzón', the: 'el buzón' },
  banderines: { name: 'Banderines', the: 'los banderines' }, casita: { name: 'Casita', the: 'la casita' }, arcoiris: { name: 'Arcoíris', the: 'el arcoíris' }, coronas: { name: 'Coronitas', the: 'las coronitas' },
};

const counted = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;
export const daysText = (days: number) => counted(days, 'día', 'días');

export function streakNote({ days, together, rested }: StreakView, best: number, paired: boolean): string {
  if (!paired) return 'La racha empieza cuando tu pareja se una al nido.';
  if (together) return days === 1 ? 'Hoy entraron los dos. ¡Así empieza la racha!' : 'Hoy entraron los dos. ¡La racha sigue!';
  if (!days) return best ? 'La racha se apagó. Si hoy entran los dos, vuelve a empezar.' : 'Si hoy entran los dos, empieza la racha.';
  const goal = `Si hoy entran los dos, llegan a ${days + 1} días.`;
  return rested ? `${rested === 1 ? 'Gastaron un descanso' : `Gastaron ${rested} descansos`} y la racha sigue viva. ${goal}` : goal;
}

export const restsText = (left: number) => (left ? `Este mes les ${left === 1 ? 'queda 1 descanso' : `quedan ${left} descansos`}.` : 'Ya no les quedan descansos este mes.');

const SHORT = ['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do'], MARKS: Record<DayMark, string> = { both: 'entraron los dos', rest: 'día de descanso', missed: 'no coincidieron', waiting: 'todavía falta alguien' };
export const dayLabel = (date: IsoDate, today: IsoDate) => (daysBetween(date, today) ? SHORT[weekday(date)]! : 'Hoy');
export const markText = (date: IsoDate, mark: DayMark) => `${longDate(date)}: ${MARKS[mark]}`;

const NEED: Record<DecorBy, (goal: number) => string> = { streak: (goal) => `Racha de ${goal} días`, bills: (goal) => `${goal} pagos a tiempo`, eggs: (goal) => (goal === 1 ? 'La primera meta cumplida' : `${goal} metas cumplidas`) };
export const needText = ({ by, goal }: Decor) => NEED[by](goal);

export function leftText({ by, goal, have }: Decor): string {
  const left = goal - have, falta = left === 1 ? 'Falta' : 'Faltan';
  return { streak: `${falta} ${daysText(left)} de racha`, bills: `${falta} ${counted(left, 'pago', 'pagos')} a tiempo`, eggs: `${falta} ${counted(left, 'meta', 'metas')} por cumplir` }[by];
}

export const decorLabel = (decor: Decor) => `${DECOR_WORDS[decor.id].name}: ${decor.won ? (decor.shown ? 'en el nido' : 'guardado') : `${needText(decor)}, van ${decor.have}`}`;

const WHY: Record<DecorBy, (goal: number) => string> = { streak: (goal) => `${goal} días seguidos entrando los dos.`, bills: (goal) => `${goal} pagos hechos a tiempo.`, eggs: (goal) => (goal === 1 ? 'Cumplieron su primera meta.' : `${goal} metas cumplidas.`) };
export function prizeWords(prizes: Pick<Prize, 'id'>[], decor: Decor[]): { title: string; note: string } {
  const [first] = prizes, about = decor.find(({ id }) => id === first?.id);
  if (!first || !about) return { title: '', note: '' };
  if (prizes.length === 1) return { title: `¡Ganaron ${DECOR_WORDS[first.id].the}!`, note: WHY[about.by](about.goal) };
  const all = listed(prizes.map(({ id }) => DECOR_WORDS[id].the));
  return { title: `¡Ganaron ${prizes.length} adornos!`, note: `${all.charAt(0).toUpperCase()}${all.slice(1)}.` };
}

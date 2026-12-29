import { shortDate, today } from '../../domain/calendar/dates';
import { momentOf } from '../../domain/calendar/time';
import { hourText } from './calendar';

export const cutWords = {
  title: 'Se fue el internet',
  body: 'Los pajaritos no logran conectarse. Revisa el wifi o los datos del celular. Apenas vuelva, la app sigue sola.',
  retry: 'Intentar otra vez',
};

export function seenText(at: number, online: boolean) {
  // La hora ya termina en punto: «3:40 p. m.»
  const { date, time } = momentOf(new Date(at)), hour = hourText(time), when = date === today() ? `hoy a las ${hour}` : `el ${shortDate(date)} a las ${hour}`;
  return `${online ? 'No pude actualizar.' : 'Sin internet.'} Esto es lo último que viste, ${when}`;
}

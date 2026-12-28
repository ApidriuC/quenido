import type { BillReminder, DateReminder, GoalReminder, Reminder, ReminderGroup } from '../../domain/reminders/reminders';
import { hourText } from './calendar';
import { listed } from './words';

export const GROUPS: { id: ReminderGroup; label: string; note: string }[] = [
  { id: 'bills', label: 'Pagos', note: '3 días antes, el día que vence y al otro día si falta.' },
  { id: 'dates', label: 'Fechas', note: 'Citas: un día y 2 horas antes. Cumpleaños y aniversario: una semana antes y ese día.' },
  { id: 'goals', label: 'Huevitos', note: '3 días antes de acabar el mes, si falta la cuota.' },
];

type Words = { title: string; body: string };

// Sale en la pantalla bloqueada: nunca lleva cifras, y lo propio va sin nombre para que siga siendo privado.
function billText({ daysLeft, personal, names }: BillReminder): Words {
  const many = names.length > 1, who = personal ? (many ? `${names.length} pagos tuyos` : 'Un pago tuyo') : many ? `${names.length} pagos` : names[0]!;
  const what = daysLeft < 0 ? (many ? 'vencieron ayer' : 'venció ayer') : `${many ? 'vencen' : 'vence'} ${daysLeft ? `en ${daysLeft} días` : 'hoy'}`;
  const list = many && !personal ? `${listed(names)}. ` : '';
  return { title: `${who} ${what}`, body: `${list}${daysLeft < 0 ? 'Si ya está pago, márcalo en Dinero.' : personal ? 'Míralo en Lo mío.' : 'Míralo en Dinero.'}` };
}

function dateText({ about, lead, title, startsAt }: DateReminder): Words {
  if (about === 'anniversary') return lead === 'week' ? { title: 'En una semana es su aniversario', body: 'Buen momento para planear algo lindo.' } : { title: '¡Feliz aniversario!', body: 'Hoy es el día de los dos.' };
  if (about === 'birthday') return lead === 'week' ? { title: `En una semana cumple años ${title}`, body: 'Alcanzas a preparar una sorpresa.' } : { title: `¡Hoy cumple años ${title}!`, body: 'Que el primer abrazo sea el tuyo.' };
  const when = { week: 'En una semana', day: 'Mañana', hours: 'En 2 horas', today: 'Hoy' }[lead];
  return { title: `${when}: ${title}`, body: startsAt ? `Empieza a las ${hourText(startsAt)}`.replace('a las 1:', 'a la 1:') : 'Míralo en Fechas.' };
}

const goalText = ({ names }: GoalReminder): Words => (names.length > 1
  ? { title: `A ${names.length} huevitos les falta la cuota de este mes`, body: `${listed(names)}. Quedan 3 días.` }
  : { title: `A ${names[0]} le falta la cuota de este mes`, body: 'Quedan 3 días para ponerla.' });

export const reminderText = (reminder: Reminder): Words => (reminder.group === 'bills' ? billText(reminder) : reminder.group === 'dates' ? dateText(reminder) : goalText(reminder));

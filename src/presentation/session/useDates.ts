import { useMemo } from 'react';
import { comingUp } from '../../domain/calendar/agenda';
import { useHome } from './SessionProvider';
import { useMoney } from './useMoney';

export function useDates() {
  const { nest, date, view } = useMoney(), { events } = useHome(), { paydays } = nest.profile;
  const birthdays = useMemo(() => [nest.me, nest.partner].flatMap((bird) => (bird?.birthday ? [{ who: bird.userId, name: bird.bird.name, day: bird.birthday }] : [])), [nest]);
  const source = useMemo(() => ({ events, birthdays, paydays, bills: view.bills }), [events, birthdays, paydays, view.bills]);
  const coming = useMemo(() => comingUp(source, date), [source, date]);
  return { nest, date, events, source, coming };
}

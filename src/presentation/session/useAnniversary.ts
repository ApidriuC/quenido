import { useState } from 'react';
import type { IsoDate } from '../../domain/calendar/dates';
import { checkAnniversary } from '../../domain/calendar/events';
import { useCheer } from './CheerProvider';
import { useHome, useSession } from './SessionProvider';
import { useAction } from './useAction';
import { useSaving } from './useSaving';

export function useAnniversary() {
  const { services: { calendar }, date } = useSession(), { events } = useHome(), saveAndLook = useSaving(), cheer = useCheer(), [id] = useState(() => calendar.newId()), [day, setDay] = useState<IsoDate | ''>('');
  const form = useAction(() => checkAnniversary(day, date)), known = events.find((event) => event.anniversary) ?? null;
  const save = (then?: () => void) => void form.run(() => saveAndLook(() => calendar.saveAnniversary(id, day), { stays: !then }), () => { cheer('¡Aniversario en el calendario!'); then?.(); });
  return { day, setDay, form, save, known };
}

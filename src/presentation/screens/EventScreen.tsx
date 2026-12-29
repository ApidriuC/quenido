import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { isRealDate, type IsoDate } from '../../domain/calendar/dates';
import { checkEvent, type EventDraft, type EventKind, type NestEvent } from '../../domain/calendar/events';
import { nextOccurrence, occursOn } from '../../domain/calendar/recurrence';
import { EventDayField, TimeField } from '../components/calendar';
import { Field } from '../components/fields';
import { IconPicker } from '../components/icons';
import { Sheet } from '../components/layout';
import { Label, Pills, Segment, Text } from '../components/ui';
import { REPEATS } from '../copy/calendar';
import { useCheer } from '../session/CheerProvider';
import { useHome, useSession } from '../session/SessionProvider';
import { useAction } from '../session/useAction';
import { useSaving } from '../session/useSaving';
import { plumes } from '../theme/theme';

const KINDS: [EventKind, string][] = [['plan', 'Evento'], ['special', 'Fecha especial']];

export function EventScreen() {
  const { id, day } = useLocalSearchParams<{ id?: string; day?: string }>(), { events } = useHome(), { date } = useSession(), [old] = useState(() => events.find((event) => event.id === id) ?? null);
  if (id && !old) return <Sheet title="Fecha"><Text>Eso ya no está. Quizás tu pareja lo quitó.</Text></Sheet>;
  return <EventForm old={old} day={day && isRealDate(day) ? day : date} />;
}

function EventForm({ old, day }: { old: NestEvent | null; day: IsoDate }) {
  const router = useRouter(), { services: { calendar }, date } = useSession(), { nest, events } = useHome(), saveAndLook = useSaving(), cheer = useCheer(), [id] = useState(() => old?.id ?? calendar.newId());
  const [draft, setDraft] = useState<EventDraft>(() => (old ? { ...old, repeats: old.repeats === 'none' ? 'year' : old.repeats } : { title: '', icon: 'corazon', kind: 'plan', repeats: 'year', startsOn: day, startsAt: null }));
  const change = (part: Partial<EventDraft>) => setDraft((now) => ({ ...now, ...part })), form = useAction(() => checkEvent(draft)), special = draft.kind === 'special';
  const show = () => router.dismissTo({ pathname: '/dates', params: { day: (special && nextOccurrence(draft, date)) || draft.startsOn, at: String(Date.now()) } });
  const save = () => form.run(() => saveAndLook(() => calendar.save(id, draft, !old)), () => { cheer('¡Fecha guardada!'); show(); });
  const drop = () => form.run(() => saveAndLook(() => calendar.remove(id), { gone: [id] }), () => { cheer('Listo, lo quitamos'); router.back(); });
  return (
    <Sheet title={old ? 'Editar fecha' : 'Nueva fecha'} form={form} save="Guardar" onSave={() => void save()} drop={old ? 'Quitar' : undefined} onDrop={() => void drop()}>
      <Field label="Nombre" name="name" placeholder="Ej.: cita, cumpleaños" autoComplete="off" maxLength={60} value={draft.title} onChangeText={(title) => change({ title })} />
      <Segment options={KINDS} value={draft.kind} onPick={(kind) => change({ kind })} />
      <EventDayField value={draft.startsOn} now={date} busy={(on) => events.some((event) => occursOn(event, on))} plume={plumes[nest.me.bird.color]} onChange={(startsOn) => change({ startsOn })} />
      {special ? <View><Label>¿Cada cuánto se repite?</Label><Pills options={REPEATS} value={draft.repeats === 'none' ? 'year' : draft.repeats} onPick={(repeats) => change({ repeats })} /></View>
        : <TimeField value={draft.startsAt} plume={plumes[nest.partner?.bird.color ?? nest.me.bird.color]} onChange={(startsAt) => change({ startsAt })} />}
      <IconPicker set="event" value={draft.icon} onPick={(icon) => change({ icon })} />
    </Sheet>
  );
}

import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import type { SoundName } from '../../application/ports';
import { sameMonth } from '../../domain/calendar/dates';
import { checkMovement } from '../../domain/money/forms';
import { toDraft, type Movement, type MovementDraft } from '../../domain/money/ledger';
import { formatMoney } from '../../domain/money/money';
import { leftAfter } from '../../domain/money/overview';
import { hasFund } from '../../domain/money/split';
import { iconOf } from '../art/icons';
import { DateField } from '../components/calendar';
import { Field } from '../components/fields';
import { IconPicker } from '../components/icons';
import { Sheet } from '../components/layout';
import { AmountField, SourcePicker } from '../components/money';
import { Segment, Text } from '../components/ui';
import { useMovement } from '../session/ArchiveProvider';
import { useCheer } from '../session/CheerProvider';
import { useAction } from '../session/useAction';
import { useMoney } from '../session/useMoney';
import { plumes } from '../theme/theme';

const FIRST_ICON = { in: 'dinero', out: { shared: 'mercado', own: 'cena' } } as const;

export function MovementScreen() {
  const { id, flow, source } = useLocalSearchParams<{ id?: string; flow?: string; source?: string }>(), { nest } = useMoney(), found = useMovement(id), [old] = useState(found);
  if (id && !old) return <Sheet title="Movimiento"><Text>Eso ya no está. Quizás tu pareja lo quitó.</Text></Sheet>;
  return <MovementForm old={old} flow={flow === 'in' ? 'in' : 'out'} source={source === 'own' || (source !== 'shared' && !hasFund(nest.plan)) ? 'own' : 'shared'} />;
}

function MovementForm({ old, flow, source }: { old: Movement | null; flow: 'in' | 'out'; source: 'shared' | 'own' }) {
  const router = useRouter(), { money, nest, ledger, date, view, saveAndLook } = useMoney(), cheer = useCheer(), [id] = useState(() => old?.id ?? money.newId());
  const [draft, setDraft] = useState<MovementDraft>(() => (old ? toDraft(old) : { name: '', icon: flow === 'in' ? FIRST_ICON.in : FIRST_ICON.out[source], amount: 0, flow, source, movedOn: date, billId: null, dueOn: null, goalId: null }));
  const change = (part: Partial<MovementDraft>) => setDraft((now) => ({ ...now, ...part }));
  const ready = { ...draft, name: draft.name.trim() ? draft.name : iconOf(draft.icon).label }, form = useAction(() => checkMovement(ready, date)), gain = draft.flow === 'in';
  const finish = (text: string, sound?: SoundName) => () => { cheer(text, sound); router.back(); };
  const save = () => form.run(() => saveAndLook(() => money.saveMovement(id, ready, !old)), finish(old ? '¡Cambio guardado!' : `${gain ? '¡Ingreso' : '¡Gasto'} de ${formatMoney(draft.amount)} anotado!`, 'coin'));
  const drop = () => form.run(() => saveAndLook(() => money.removeMovement(id), { gone: [id] }), finish('Listo, lo quitamos'));
  const after = draft.amount && sameMonth(draft.movedOn, date) ? leftAfter(nest, ledger, date, draft, id)[draft.source] : null;
  return (
    <Sheet title={`${old ? 'Editar' : 'Nuevo'} ${gain ? 'ingreso' : 'gasto'}`} form={form} save={gain ? 'Guardar ingreso' : 'Guardar gasto'} onSave={() => void save()} drop={old ? 'Quitar' : undefined} onDrop={() => void drop()}>
      <Segment options={[['out', 'Gasto'], ['in', 'Ingreso extra']]} value={draft.flow} onPick={(next) => change({ flow: next, icon: next === 'in' ? FIRST_ICON.in : FIRST_ICON.out[draft.source] })} />
      <AmountField label={gain ? '¿Cuánto entró?' : '¿Cuánto fue?'} big value={draft.amount} onChange={(amount) => change({ amount })} />
      <Field label={gain ? '¿De qué?' : '¿En qué?'} name="name" placeholder={gain ? 'Ej.: prima' : 'Ej.: almuerzo'} autoComplete="off" maxLength={60} value={draft.name} onChangeText={(name) => change({ name })} />
      <DateField value={draft.movedOn} now={date} plume={plumes[nest.me.bird.color]} onChange={(movedOn) => change({ movedOn })} />
      <SourcePicker label={gain ? '¿A dónde entra?' : '¿De dónde salió?'} value={draft.source} onPick={(next) => change({ source: next })} after={after}
        notes={{ shared: `Tiene ${formatMoney(view.purses.shared.left)}`, own: `Tengo ${formatMoney(view.purses.own.left)}` }} />
      <IconPicker key={draft.flow} set={draft.flow} value={draft.icon} onPick={(icon) => change({ icon })} />
    </Sheet>
  );
}

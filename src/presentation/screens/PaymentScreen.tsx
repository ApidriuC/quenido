import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import type { SoundName } from '../../application/ports';
import { sameMonth } from '../../domain/calendar/dates';
import { checkMovement } from '../../domain/money/forms';
import { toDraft, type Movement, type MovementDraft } from '../../domain/money/ledger';
import { formatMoney } from '../../domain/money/money';
import { leftAfter } from '../../domain/money/overview';
import { hasFund } from '../../domain/money/split';
import { DateField } from '../components/calendar';
import { Chip } from '../components/icons';
import { Sheet } from '../components/layout';
import { AmountField, SourcePicker } from '../components/money';
import { Card, Text } from '../components/ui';
import { nearDate, ownerName } from '../copy/money';
import { useMovement } from '../session/ArchiveProvider';
import { useCheer } from '../session/CheerProvider';
import { useAction } from '../session/useAction';
import { useMoney } from '../session/useMoney';
import { plumes } from '../theme/theme';

const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

export function PaymentScreen() {
  const params = useLocalSearchParams<{ id?: string; bill?: string }>(), { nest, date, view } = useMoney();
  const bill = view.bills.find(({ id }) => id === params.bill), found = useMovement(params.id ?? bill?.payment?.id), [old] = useState(found);
  const [draft] = useState<MovementDraft | null>(() => (old ? toDraft(old) : bill ? { name: bill.name, icon: bill.icon, amount: bill.amount, flow: 'out', source: bill.personal || !hasFund(nest.plan) ? 'own' : 'shared', movedOn: date, billId: bill.id, dueOn: bill.dueOn, goalId: null } : null));
  if (!draft) return <Sheet title="Pago"><Text>Ese pago ya no está. Quizás tu pareja lo quitó.</Text></Sheet>;
  if (old?.source === 'own' && old.ownerId !== nest.me.userId) {
    return (
      <Sheet title={`Pago: ${old.name}`}>
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Chip icon={old.icon} size={48} />
          <Text style={{ flex: 1 }}>Lo pagó <Text weight="semibold">{ownerName(old.ownerId, nest)}</Text> de su propia plata: {formatMoney(old.amount)}, {nearDate(old.movedOn, date).toLowerCase()}.</Text>
        </Card>
      </Sheet>
    );
  }
  return <PaymentForm old={old} start={draft} />;
}

function PaymentForm({ old, start }: { old: Movement | null; start: MovementDraft }) {
  const router = useRouter(), { money, nest, ledger, date, view, saveAndLook } = useMoney(), cheer = useCheer(), [id] = useState(() => old?.id ?? money.newId()), [draft, setDraft] = useState(start);
  const change = (part: Partial<MovementDraft>) => setDraft((now) => ({ ...now, ...part })), form = useAction(() => checkMovement(draft, date));
  const finish = (text: string, sound?: SoundName) => () => { cheer(text, sound); router.back(); };
  const save = () => form.run(() => saveAndLook(() => money.saveMovement(id, draft, !old)), finish(old ? '¡Cambio guardado!' : `¡${draft.name} al día!`, old ? 'coin' : 'party'));
  const drop = () => form.run(() => saveAndLook(() => money.removeMovement(id), { gone: [id] }), finish(`${draft.name} vuelve a pendientes`));
  const after = draft.amount && sameMonth(draft.movedOn, date) ? leftAfter(nest, ledger, date, draft, id)[draft.source] : null;
  return (
    <Sheet title={old ? `Pago: ${draft.name}` : `Pagar ${lowerFirst(draft.name)}`} form={form} save={old ? 'Guardar' : 'Registrar pago'} onSave={() => void save()} drop={old ? 'Deshacer' : undefined} onDrop={() => void drop()}>
      <AmountField label="¿Cuánto pagaste?" big value={draft.amount} onChange={(amount) => change({ amount })} />
      <DateField value={draft.movedOn} now={date} plume={plumes[nest.me.bird.color]} onChange={(movedOn) => change({ movedOn })} />
      <SourcePicker label="¿De dónde salió?" value={draft.source} onPick={(source) => change({ source })} after={after}
        notes={{ shared: `Tiene ${formatMoney(view.purses.shared.left)}`, own: `Tengo ${formatMoney(view.purses.own.left)}` }} />
    </Sheet>
  );
}

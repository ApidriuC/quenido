import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Switch, View } from 'react-native';
import { checkBill } from '../../domain/money/forms';
import type { Bill, BillDraft } from '../../domain/money/ledger';
import { hasFund } from '../../domain/money/split';
import { DayField } from '../components/calendar';
import { Field } from '../components/fields';
import { IconPicker } from '../components/icons';
import { Sheet } from '../components/layout';
import { AmountField, SourcePicker } from '../components/money';
import { Card, Text } from '../components/ui';
import { ownerName } from '../copy/money';
import { useCheer } from '../session/CheerProvider';
import { useAction } from '../session/useAction';
import { useMoney } from '../session/useMoney';
import { color } from '../theme/theme';

export function BillScreen() {
  const { id, source } = useLocalSearchParams<{ id?: string; source?: string }>(), { nest, ledger } = useMoney(), [old] = useState(() => ledger.bills.find((bill) => bill.id === id) ?? null);
  if (id && !old) return <Sheet title="Pago"><Text>Ese pago ya no está. Quizás tu pareja lo quitó.</Text></Sheet>;
  return <BillForm old={old} personal={source === 'own' || (source !== 'shared' && !hasFund(nest.plan))} />;
}

function BillForm({ old, personal }: { old: Bill | null; personal: boolean }) {
  const router = useRouter(), { money, nest, saveAndLook } = useMoney(), cheer = useCheer(), [id] = useState(() => old?.id ?? money.newId());
  const [draft, setDraft] = useState<BillDraft>(() => (old ? { name: old.name, icon: old.icon, amount: old.amount, dueDay: old.dueDay, personal: old.personal, main: old.main } : { name: '', icon: 'casa', amount: 0, dueDay: 0, personal, main: false }));
  const change = (part: Partial<BillDraft>) => setDraft((now) => ({ ...now, ...part })), form = useAction(() => checkBill(draft)), theirs = old !== null && !old.personal && old.ownerId !== nest.me.userId;
  const finish = (text: string) => () => { cheer(text); router.back(); };
  const save = () => form.run(() => saveAndLook(() => money.saveBill(id, draft, !old)), finish('¡Pago guardado!'));
  const drop = () => form.run(() => saveAndLook(() => money.removeBill(id), { gone: [id] }), finish('Listo, lo quitamos'));
  return (
    <Sheet title={old ? 'Editar pago' : 'Nuevo pago'} form={form} save="Guardar" onSave={() => void save()} drop={old ? 'Quitar' : undefined} onDrop={() => void drop()}>
      <Field label="Nombre" name="name" placeholder="Ej.: datos móviles" autoComplete="off" maxLength={60} value={draft.name} onChangeText={(name) => change({ name })} />
      <AmountField label="Valor" value={draft.amount} onChange={(amount) => change({ amount })} />
      <DayField label="Día de pago" name="dueDay" value={draft.dueDay || null} onChange={(dueDay) => change({ dueDay })} />
      <SourcePicker label="¿De dónde sale casi siempre?" value={draft.personal ? 'own' : 'shared'} onPick={(source) => change({ personal: source === 'own' })} locked={theirs ? 'own' : undefined}
        notes={{ shared: 'Lo ven los dos', own: theirs ? `Lo agregó ${ownerName(old.ownerId, nest)}` : 'Solo lo veo yo' }} />
      <IconPicker set="bill" value={draft.icon} onPick={(icon) => change({ icon })} />
      <Card style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 12, borderRadius: 22 }}>
        <View style={{ flex: 1 }}><Text weight="semibold">Mostrar de primeras</Text></View>
        <Switch accessibilityLabel="Mostrar de primeras" value={draft.main} onValueChange={(main) => change({ main })} trackColor={{ true: '#0b8f6d', false: '#b893a8' }} ios_backgroundColor="#b893a8" thumbColor={color.white} />
      </Card>
    </Sheet>
  );
}

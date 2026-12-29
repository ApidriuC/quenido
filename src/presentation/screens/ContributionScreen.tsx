import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { SoundName } from '../../application/ports';
import { sameMonth } from '../../domain/calendar/dates';
import { goalPercent, roomLeft, suggestedNow, type Accessory, type Goal } from '../../domain/goals/goals';
import { checkMovement } from '../../domain/money/forms';
import { toDraft, type Balances, type Movement, type MovementDraft } from '../../domain/money/ledger';
import { formatMoney } from '../../domain/money/money';
import { leftAfter } from '../../domain/money/overview';
import { hasFund } from '../../domain/money/split';
import { GoalEgg } from '../art/GoalEgg';
import { DateField } from '../components/calendar';
import { Sheet } from '../components/layout';
import { AmountField, SourcePicker } from '../components/money';
import { Card, Pills, Text } from '../components/ui';
import { useMovement } from '../session/ArchiveProvider';
import { useCheer } from '../session/CheerProvider';
import { useHome } from '../session/SessionProvider';
import { useAction } from '../session/useAction';
import { useMoney } from '../session/useMoney';
import { color, plumes } from '../theme/theme';

const ICONS: Record<Accessory, string> = {
  nada: 'estrella', playa: 'playa', nieve: 'avion', moto: 'moto', carro: 'carro', casa: 'casa', grado: 'estudio', boda: 'anillo', fiesta: 'globo', bebe: 'corazon', mascota: 'mascota', musica: 'musica',
};

export function ContributionScreen() {
  const params = useLocalSearchParams<{ goal?: string; id?: string }>(), { goals } = useHome(), found = useMovement(params.id), [old] = useState(found);
  const goal = goals.find(({ id }) => id === (old ? old.goalId : params.goal)) ?? null;
  if (!old && !goal) return <Sheet title="Aporte"><Text>Eso ya no está. Quizás tu pareja lo quitó.</Text></Sheet>;
  return <ContributionForm old={old} goal={goal} />;
}

function whatIsLeft(own: boolean, before: Balances, after: Balances): [string, number] {
  if (own) return ['Me quedan', after.own];
  if (after.shared === before.shared) return ['Para ahorrar quedan', after.saving];
  return [before.saving ? 'Usan todo lo de ahorrar y al hogar le quedan' : 'Al fondo le quedan', after.shared];
}

function ContributionForm({ old, goal }: { old: Movement | null; goal: Goal | null }) {
  const router = useRouter(), { money, nest, ledger, date, saveAndLook } = useMoney(), cheer = useCheer(), [id] = useState(() => old?.id ?? money.newId()), saved = useMovement(id);
  // Se mira la meta sin este aporte: así editarlo no lo cuenta dos veces.
  const empty = goal && { ...goal, saved: goal.saved - (saved?.amount ?? 0) }, put = goal ? (ledger.put[goal.id] ?? 0) - (saved && sameMonth(saved.movedOn, date) ? saved.amount : 0) : 0;
  const room = empty ? roomLeft(empty) : 0, quota = empty ? suggestedNow(empty, put) : 0;
  const [draft, setDraft] = useState<MovementDraft>(() => (old ? toDraft(old) : { name: goal?.name ?? '', icon: ICONS[goal?.accessory ?? 'nada'], amount: quota, flow: 'out', source: hasFund(nest.plan) ? 'shared' : 'own', movedOn: date, billId: null, dueOn: null, goalId: goal?.id ?? null }));
  const change = (part: Partial<MovementDraft>) => setDraft((now) => ({ ...now, ...part })), most = empty ? room : undefined, form = useAction(() => checkMovement(draft, date, most));
  const before = leftAfter(nest, ledger, date, { ...draft, amount: 0 }, id), after = leftAfter(nest, ledger, date, draft, id), own = draft.source === 'own', [afterText, left] = whatIsLeft(own, before, after);
  const finish = (text: string, sound?: SoundName) => () => { cheer(text, sound); router.back(); };
  const born = empty && draft.amount >= room ? empty.name : '', save = () => form.run(() => saveAndLook(() => money.saveMovement(id, draft, !old, most)), born ? finish(`¡Nació ${born}!`, 'hatch') : finish(old ? '¡Cambio guardado!' : `¡+${formatMoney(draft.amount)} para ${draft.name}!`, 'egg'));
  const drop = () => form.run(() => saveAndLook(() => money.removeMovement(id), { stays: true }), finish('Listo, la plata volvió'));
  const quick: [string, string][] = [...(quota && quota < room ? [[String(quota), `Lo del mes: ${formatMoney(quota)}`] as [string, string]] : []), ...(room ? [[String(room), `Todo lo que falta: ${formatMoney(room)}`] as [string, string]] : [])];
  return (
    <Sheet title={old ? `Aporte: ${draft.name}` : `Para ${draft.name}`} form={form} save={old ? 'Guardar' : 'Poner plata'} onSave={() => void save()} drop={old ? 'Quitar' : undefined} onDrop={() => void drop()}>
      {empty ? (
        <Card style={styles.goal}>
          <GoalEgg accessory={empty.accessory} color={empty.color} percent={goalPercent({ ...empty, saved: empty.saved + draft.amount })} width={78} />
          <View style={{ flex: 1 }}>
            <Text weight="bold" size={22}>{goalPercent({ ...empty, saved: empty.saved + draft.amount })} %</Text>
            <Text size={15}>Van {formatMoney(empty.saved)} de {formatMoney(empty.target)}</Text>
            {empty.monthly ? <Text size={15} tone={color.soft}>Este mes: {formatMoney(put)} de {formatMoney(empty.monthly)}</Text> : null}
          </View>
        </Card>
      ) : null}
      <View style={{ gap: 10 }}>
        <AmountField label="¿Cuánto van a poner?" big value={draft.amount} onChange={(amount) => change({ amount })} />
        {quick.length ? <Pills options={quick} value={String(draft.amount)} onPick={(amount) => { change({ amount: Number(amount) }); form.touch('amount'); }} /> : null}
      </View>
      <View>
        <SourcePicker label="¿De dónde sale?" value={draft.source} onPick={(source) => change({ source })} afterText={afterText} after={draft.amount && sameMonth(draft.movedOn, date) ? left : null}
          notes={{ shared: before.saving ? `${formatMoney(before.saving)} para ahorrar` : `Tiene ${formatMoney(before.shared)}`, own: `Tengo ${formatMoney(before.own)}` }} />
        {own && nest.partner ? <Text size={15} tone={color.soft} style={{ marginTop: 6, marginHorizontal: 4 }}>{nest.partner.bird.name} verá crecer el huevito. De dónde salió solo lo ves tú.</Text> : null}
      </View>
      <DateField value={draft.movedOn} now={date} plume={plumes[nest.me.bird.color]} onChange={(movedOn) => change({ movedOn })} />
    </Sheet>
  );
}

const styles = StyleSheet.create({ goal: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 12 } });

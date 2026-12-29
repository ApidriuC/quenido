import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { formatMoney, parseMoney } from '../../domain/money/money';
import { hasFund, splitMonth, type MonthPlan, type SplitMode } from '../../domain/money/split';
import { checkPlan, nestIncomes } from '../../domain/nest/nest';
import { BirdIcon } from '../art/Bird';
import { Field } from '../components/fields';
import { Sheet } from '../components/layout';
import { NARROW, PercentSlider } from '../components/money';
import { Card, Label, Segment, Text } from '../components/ui';
import { useCheer } from '../session/CheerProvider';
import { useSession } from '../session/SessionProvider';
import { useAction } from '../session/useAction';
import { useMoney } from '../session/useMoney';
import { color, plumes } from '../theme/theme';

const MODES: Record<SplitMode, { title: string; note: string }> = {
  half: { title: 'El sobrante, mitad y mitad', note: 'Se divide en partes iguales.' },
  proportional: { title: 'El sobrante, según el aporte', note: 'Cada quien recibe según lo que aporta.' },
  custom: { title: 'El sobrante, a la medida', note: 'Ustedes eligen el porcentaje.' },
};

export function SplitScreen() {
  const router = useRouter(), { services } = useSession(), { nest, ledger, view, saveAndLook } = useMoney(), { me, partner } = nest, cheer = useCheer(), narrow = useWindowDimensions().width < NARROW;
  const [plan, setPlan] = useState<MonthPlan>(nest.plan), change = (part: Partial<MonthPlan>) => setPlan((old) => ({ ...old, ...part })), form = useAction(() => checkPlan(plan, nest));
  const split = splitMonth(plan, nestIncomes(nest)), extra = view.purses.shared.extra, other = me.seat === 1 ? 2 : 1, home = plan.homeAmount + extra, total = Math.max(1, home + plan.savingAmount + split.leftover);
  const fixed = ledger.bills.filter((bill) => !bill.personal).reduce((sum, bill) => sum + bill.amount, 0), plume = plumes[me.bird.color], theirs = plumes[partner?.bird.color ?? 'gris'];
  const save = () => form.run(() => saveAndLook(() => services.nest.savePlan(nest, plan)), () => { cheer('¡Reparto guardado!'); router.back(); });
  const parts = [['Hogar', home, color.blue], ['Ahorro', plan.savingAmount, color.yellow], ['Sobrante', split.leftover, color.green]] as const;
  const people = [{ name: me.bird.name, seat: me.seat, look: plume, flip: false }, { name: partner?.bird.name ?? 'Tu pareja', seat: other, look: theirs, flip: true }] as const;
  return (
    <Sheet title="Cómo repartimos" form={form} save="Guardar" onSave={() => void save()}>
      <Card style={{ padding: 14 }}>
        <Text size={15} tone={color.soft}>Entró a la cuenta este mes</Text>
        <Text weight="bold" size={26}>{formatMoney(split.income + extra)}</Text>
        <View style={styles.bar} aria-hidden>{parts.map(([name, amount, tone]) => <View key={name} style={{ width: `${(amount / total) * 100}%`, backgroundColor: tone }} />)}</View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 }}>
          {parts.map(([name, amount, tone]) => <View key={name}><View style={styles.legend}><View style={[styles.dot, { backgroundColor: tone }]} /><Text size={14}>{name}</Text></View><Text weight="semibold">{formatMoney(amount)}</Text></View>)}
        </View>
        <Text weight="bold" size={18} style={{ marginTop: 14 }}>{hasFund(plan) ? MODES[plan.splitMode].title : 'Sin fondo, cada quien con lo suyo'}</Text>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
          {people.map(({ name, seat, look, flip }) => (
            <View key={seat} style={[styles.person, { backgroundColor: look.tint }]}>
              <BirdIcon plume={look} size={narrow ? 30 : 48} flip={flip} />
              <View style={{ flex: 1 }}><Text size={15} numberOfLines={1}>{name}</Text><Text weight="bold" size={17} adjustsFontSizeToFit numberOfLines={1}>{formatMoney(split.share[seat])}</Text><Text size={14}>{split.percent[seat]} %</Text></View>
            </View>
          ))}
        </View>
      </Card>
      {split.missing ? <Text weight="semibold" tone={color.danger} accessibilityRole="alert" style={{ marginHorizontal: 4 }}>Con estos ingresos faltan {formatMoney(split.missing)}.</Text> : null}
      <View>
        <Label>El sobrante se reparte</Label>
        <Segment options={[['half', 'Mitad'], ['proportional', 'Proporcional'], ['custom', 'A la medida']]} value={plan.splitMode} onPick={(splitMode) => change({ splitMode })} />
        <Text size={15} style={{ marginTop: 8, marginHorizontal: 4 }}>{MODES[plan.splitMode].note}</Text>
      </View>
      {plan.splitMode === 'custom' ? (
        <View><Label>{`Mueve para ajustar: ${me.bird.name} ${me.seat === 1 ? plan.splitPercent : 100 - plan.splitPercent} %`}</Label>
          <PercentSlider label={`Parte de ${me.bird.name}`} value={me.seat === 1 ? plan.splitPercent : 100 - plan.splitPercent} onChange={(percent) => change({ splitPercent: me.seat === 1 ? percent : 100 - percent })} /></View>
      ) : null}
      <View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {([['Para el hogar', 'homeAmount'], ['Para ahorrar', 'savingAmount']] as const).map(([label, key]) => (
            <View key={key} style={{ flex: 1 }}><Field label={label} name={key} placeholder="$0" keyboardType="number-pad" inputMode="numeric" autoComplete="off" maxLength={14} value={plan[key] ? formatMoney(plan[key]) : ''} onChangeText={(text) => change({ [key]: parseMoney(text) })} /></View>
          ))}
        </View>
        <Text size={15} style={{ marginTop: 8, marginHorizontal: 4 }}>Los pagos del hogar suman {formatMoney(fixed)}. Lo de ahorrar queda listo para ponerlo en los huevitos.</Text>
      </View>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Pressable accessibilityRole="button" onPress={() => router.push('/edit-profile')} style={[styles.income, { backgroundColor: plume.tint }]}>
          <Text size={15}>Ingreso de {me.bird.name}</Text><Text weight="bold" size={19}>{me.income ? formatMoney(me.income) : 'Sin poner'}</Text><Text size={14} style={{ textDecorationLine: 'underline' }}>Editar en mi perfil</Text>
        </Pressable>
        {partner ? <View style={[styles.income, { backgroundColor: theirs.tint }]}><Text size={15}>Ingreso de {partner.bird.name}</Text><Text weight="bold" size={19}>{partner.income ? formatMoney(partner.income) : 'Sin poner'}</Text><Text size={14}>Se edita en su perfil</Text></View> : null}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', height: 22, marginTop: 10, borderRadius: 11, overflow: 'hidden', backgroundColor: color.blush },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  person: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8, paddingHorizontal: 6, borderRadius: 20 },
  income: { flex: 1, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 24 },
});

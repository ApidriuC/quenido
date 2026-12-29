import { useIsFocused, useRouter } from 'expo-router';
import { Pressable, StyleSheet, View, type Animated } from 'react-native';
import { goalPercent, totalSaved, type Goal } from '../../domain/goals/goals';
import { formatMoney } from '../../domain/money/money';
import { GoalEgg } from '../art/GoalEgg';
import { eggPose, moodOf } from '../art/idle';
import { Lively } from '../art/Lively';
import { Page } from '../components/layout';
import { useBlinks, useGesture } from '../components/motion';
import { Button, Card, PEN, PLUS, RoundButton, Text } from '../components/ui';
import { useCells } from '../components/useSize';
import { useCheer } from '../session/CheerProvider';
import { useHome } from '../session/SessionProvider';
import { useMoney } from '../session/useMoney';
import { color } from '../theme/theme';

const WAVE = 2600, CALM = 3000, LAG = 0.07, TURNS = 4, UNIT = 106 / 128, FOOT = '50% 92%';

type CardProps = { goal: Goal; put: number; share: number; time: Animated.Value; order: number; shut: boolean };
function GoalCard({ goal, put, share, time, order, shut }: CardProps) {
  const router = useRouter(), cheer = useCheer(), percent = goalPercent(goal), born = percent >= 100;
  return (
    <View style={{ width: `${100 / share}%`, padding: 6 }}>
      <Card style={styles.card}>
        <View style={styles.pen}><RoundButton label={`Personalizar ${goal.name}`} d={PEN} size={44} back={color.blush} onPress={() => router.push({ pathname: '/goal', params: { id: goal.id } })} /></View>
        <Lively time={time} pose={(at) => eggPose(at, (order % TURNS) * LAG, moodOf(percent))} unit={UNIT} foot={FOOT}><GoalEgg accessory={goal.accessory} color={goal.color} percent={percent} width={106} shut={shut} /></Lively>
        <Text weight="bold" size={17} accessibilityRole="header" style={styles.name}>{goal.name}</Text>
        <Text weight="bold" size={24}>{born ? '¡Nació!' : `${percent} %`}</Text>
        <Text size={14} tone={color.soft} style={{ textAlign: 'center' }}>{formatMoney(goal.saved)}{'\n'}de {formatMoney(goal.target)}</Text>
        {goal.monthly && !born ? <Text size={13} weight="medium" style={{ textAlign: 'center', marginTop: 4 }}>{put >= goal.monthly ? '¡Cuota del mes lista!' : `Este mes: ${formatMoney(put)}\nde ${formatMoney(goal.monthly)}`}</Text> : null}
        <View style={{ flex: 1 }} />
        {born ? (
          <Pressable accessibilityRole="button" accessibilityLabel={`Meta cumplida: ${goal.name}`} onPress={() => cheer(`¡${goal.name} cumplida!`, 'hatch')} style={styles.done}><Text weight="semibold" tone="#0c4a38">¡Lo lograron!</Text></Pressable>
        ) : <Button label="Poner plata" spoken={`Poner plata en ${goal.name}`} height={44} onPress={() => router.push({ pathname: '/contribution', params: { goal: goal.id } })} style={styles.put} />}
      </Card>
    </View>
  );
}

export function GoalsScreen() {
  const router = useRouter(), { goals } = useHome(), { ledger, view } = useMoney(), cells = useCells(), focused = useIsFocused(), time = useGesture(WAVE, CALM, focused), who = useBlinks(focused, Math.max(1, goals.length)), create = () => router.push('/goal');
  return (
    <Page>
      <View style={styles.head}>
        <View style={{ flex: 1 }}><Text weight="bold" size={34} accessibilityRole="header" adjustsFontSizeToFit numberOfLines={1}>{formatMoney(totalSaved(goals))}</Text><Text>Ahorrado entre los dos</Text></View>
        <RoundButton label="Nuevo huevito" d={PLUS} back={color.blue} stroke={color.white} onPress={create} />
      </View>
      {goals.length && view.saving ? <Card style={styles.ready}><Text style={{ flex: 1 }}>Listo para poner en los huevitos</Text><Text weight="bold" size={18}>{formatMoney(view.saving)}</Text></Card> : null}
      {goals.length ? <View style={styles.grid}>{goals.map((goal, i) => <GoalCard key={goal.id} goal={goal} put={ledger.put[goal.id] ?? 0} share={cells} time={time} order={i} shut={who === i} />)}</View> : (
        <Card style={styles.empty}>
          <Lively time={time} pose={(at) => eggPose(at, 0, 'calm')} unit={UNIT} foot={FOOT}><GoalEgg accessory="playa" color="#ffd63d" percent={30} width={132} shut={who === 0} /></Lively>
          <Text weight="bold" size={20} style={{ textAlign: 'center' }}>¿Con qué sueñan?</Text>
          <Text style={{ textAlign: 'center' }}>Cada meta es un huevito que se va llenando. Al completarla, nace.</Text>
          <Button label="Crear el primer huevito" height={48} style={{ alignSelf: 'stretch', marginTop: 6 }} onPress={create} />
        </Card>
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  ready: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, backgroundColor: color.mint },
  grid: { flexDirection: 'row', flexWrap: 'wrap', margin: -6 },
  card: { flex: 1, alignItems: 'center', paddingTop: 14, paddingHorizontal: 12, paddingBottom: 12 },
  pen: { position: 'absolute', right: 6, top: 6, zIndex: 1 },
  name: { marginTop: 8, lineHeight: 20, textAlign: 'center' },
  put: { alignSelf: 'stretch', marginTop: 8, paddingHorizontal: 8 },
  done: { alignSelf: 'stretch', height: 44, marginTop: 8, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: '#c5f1e2' },
  empty: { alignItems: 'center', gap: 8, paddingVertical: 24 },
});

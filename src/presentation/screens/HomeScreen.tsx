import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { longDate, type IsoDate } from '../../domain/calendar/dates';
import { totalSaved } from '../../domain/goals/goals';
import { formatMoney } from '../../domain/money/money';
import { latestFrom } from '../../domain/notes/notes';
import { Bird, BirdIcon } from '../art/Bird';
import { EGG_YELLOW, PeekingEgg } from '../art/Egg';
import { PlanNest } from '../art/PlanNest';
import { Couple, Scene } from '../art/Scene';
import { Page } from '../components/layout';
import { NARROW, NextBill } from '../components/money';
import { ReminderOffer } from '../components/ReminderCards';
import { Button, Card, Text } from '../components/ui';
import { awayText, comingDate, itemLook } from '../copy/calendar';
import { useDates } from '../session/useDates';
import { useHome } from '../session/SessionProvider';
import { useMoney } from '../session/useMoney';
import { useWelcomePartner } from '../session/useWelcomePartner';
import { color, depth, plumes } from '../theme/theme';

const Prompt = ({ title, action, onPress }: { title: string; action: string; onPress: () => void }) => (
  <Card style={{ backgroundColor: color.yellow, gap: 10 }}><Text weight="bold" size={20}>{title}</Text><Button label={action} height={48} onPress={onPress} /></Card>
);

export function HomeScreen() {
  const router = useRouter(), { nest, date, view } = useMoney(), { me, partner, plan: split } = nest, { top } = useSafeAreaInsets(), { width } = useWindowDimensions();
  const { goals, notes, events, ledger } = useHome(), { coming } = useDates(), special = coming.find(({ kind }) => kind === 'special'), plan = coming.find(({ kind }) => kind === 'plan'), message = latestFrom(notes, partner?.userId, date)?.body;
  useWelcomePartner();
  const plume = plumes[me.bird.color], next = view.pending[0], header = Math.max(top, 20), tight = width < NARROW, planLook = plan ? itemLook(plan.item, nest) : { icon: 'corazon', title: 'Sin planes todavía' };
  // El dibujo se encoge con la pantalla y el globito no: el nido baja lo necesario para que no tape a los pajaritos.
  const nestY = ((header + 136) * 390) / width + 110, tile = [styles.tile, tight && { paddingHorizontal: 12 }], big = tight ? 20 : 23, small = tight ? 13 : 15;
  const visit = (day?: IsoDate) => () => router.navigate({ pathname: '/dates', params: day ? { day, at: String(Date.now()) } : {} });
  return (
    <Page art={
      <View>
        <Scene height={nestY + 84} nestY={nestY} scale={1} sun={[254, header + 34]} label={partner ? 'Los dos pajaritos en su nido' : 'Tu pajarito espera a su pareja'}>
          {partner ? <Couple mine={plume} theirs={plumes[partner.bird.color]} /> : <><Bird x={136} y={236} plume={plume} /><PeekingEgg x={256} y={240} flip look={EGG_YELLOW} /></>}
        </Scene>
        <View style={[styles.top, { top: header + 6 }]}>
          <View style={{ flex: 1 }}><Text weight="bold" size={36} accessibilityRole="header">Quenido</Text><Text weight="medium">{longDate(date)}</Text></View>
          <Pressable accessibilityRole="button" accessibilityLabel="Mi perfil" onPress={() => router.push('/profile')} hitSlop={6} style={({ pressed }) => [styles.profile, pressed && styles.pressed]}>
            <View style={[styles.photo, { backgroundColor: plume.belly }]}><View style={styles.bird}><BirdIcon plume={plume} size={56} /></View></View>
            <Text weight="semibold" tone={color.white} maxFontSizeMultiplier={1.1}>Perfil</Text>
          </Pressable>
        </View>
        <Pressable accessibilityRole="button" accessibilityHint="Abre las noticas" onPress={() => router.navigate('/notes')} style={[styles.bubble, { top: header + 74 }]}><Text size={15} numberOfLines={2} maxFontSizeMultiplier={1.15}>{message ?? 'Hoy no hay noticas nuevas'}</Text></Pressable>
      </View>
    }>
      {partner ? null : <Prompt title="Falta tu pareja en el nido" action="Invitar a mi pareja" onPress={() => router.push('/profile')} />}
      {!me.income ? <Prompt title="¿Cuánto te entra al mes?" action="Poner mi ingreso" onPress={() => router.push('/edit-profile')} />
        : !split.homeAmount ? <Prompt title="Ahora armen el fondo del hogar" action="Armar el fondo" onPress={() => router.push('/split')} /> : null}
      {events.length || ledger.bills.length ? <ReminderOffer /> : null}
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Pressable accessibilityRole="button" onPress={() => router.navigate('/goals')} style={[tile, { backgroundColor: color.yellow }]}>
          <Text size={small} numberOfLines={1}>Ahorro de los dos</Text><Text weight="bold" size={big} adjustsFontSizeToFit numberOfLines={1} style={{ marginTop: 4 }}>{formatMoney(totalSaved(goals))}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={visit(special?.date)} style={[tile, { backgroundColor: color.blue }]}>
          <Text size={small} tone={color.white} numberOfLines={1}>{special ? itemLook(special.item, nest).title : 'Fecha especial'}</Text><Text weight="bold" size={big} tone={color.white} numberOfLines={1} style={{ marginTop: 4 }}>{special ? awayText(special.daysLeft) : 'Agregar'}</Text>
        </Pressable>
      </View>
      <Pressable accessibilityRole="button" onPress={visit(plan?.date)} style={styles.plan}>
        <PlanNest icon={planLook.icon} />
        <View style={{ flex: 1 }}><Text size={15} tone={color.soft}>Próximo plan</Text><Text weight="bold" size={21} style={{ lineHeight: 24 }}>{planLook.title}</Text><Text size={15} style={{ marginTop: 3 }}>{plan ? comingDate(plan, date) : 'Agrega uno en Fechas'}</Text></View>
      </Pressable>
      {next ? <NextBill bill={next} nest={nest} now={date} /> : null}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button label="Anotar gasto" height={52} style={styles.half} onPress={() => router.push('/movement')} />
        <Button label="Ingreso extra" look="mint" height={52} style={styles.half} onPress={() => router.push({ pathname: '/movement', params: { flow: 'in' } })} />
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  top: { position: 'absolute', left: 22, right: 16, flexDirection: 'row', alignItems: 'flex-start' },
  profile: { flexDirection: 'row', alignItems: 'center', gap: 7, height: 48, paddingLeft: 5, paddingRight: 15, borderRadius: 24, backgroundColor: color.blue, boxShadow: depth.raised },
  pressed: { transform: [{ translateY: 4 }], boxShadow: depth.sunk },
  photo: { width: 38, height: 38, borderRadius: 19, overflow: 'hidden' },
  bird: { position: 'absolute', left: -12, top: 0 },
  bubble: { position: 'absolute', left: 22, width: 232, paddingVertical: 11, paddingHorizontal: 16, borderRadius: 22, borderBottomLeftRadius: 6, backgroundColor: color.white },
  plan: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12, paddingLeft: 12, paddingRight: 16, borderRadius: 28, backgroundColor: color.white },
  tile: { flex: 1, paddingVertical: 14, paddingHorizontal: 16, borderRadius: 28 },
  half: { flex: 1, paddingHorizontal: 8 },
});

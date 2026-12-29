import { useIsFocused, useRouter } from 'expo-router';
import { Pressable, StyleSheet, View, useWindowDimensions, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { longDate, type IsoDate } from '../../domain/calendar/dates';
import { totalSaved } from '../../domain/goals/goals';
import { formatMoney } from '../../domain/money/money';
import { latestFrom } from '../../domain/notes/notes';
import { BirdIcon } from '../art/Bird';
import { Couple, useKiss } from '../art/Couple';
import { BackDecor, FarDecor, FrontDecor } from '../art/decor';
import { EGG_YELLOW, PeekingEgg } from '../art/Egg';
import { KISS_NEARS } from '../art/kiss';
import { NestBird } from '../art/Lively';
import { PlanNest } from '../art/PlanNest';
import { Scene } from '../art/Scene';
import { Stage } from '../art/stage';
import { NextJob } from '../components/chores';
import { Columns, Page } from '../components/layout';
import { LoveTile, SavingTile } from '../components/LivingTile';
import { NARROW, NextBill } from '../components/money';
import { useStill } from '../components/motion';
import { ReminderOffer } from '../components/ReminderCards';
import { StreakPill } from '../components/streak';
import { Button, Card, Text } from '../components/ui';
import { useSize } from '../components/useSize';
import { awayText, comingDate, itemLook } from '../copy/calendar';
import { useDates } from '../session/useDates';
import { useHome, useSession } from '../session/SessionProvider';
import { useStreak } from '../session/StreakProvider';
import { useMoney } from '../session/useMoney';
import { useWelcomePartner } from '../session/useWelcomePartner';
import { color, depth, plumes } from '../theme/theme';

const Prompt = ({ title, action, onPress }: { title: string; action: string; onPress: () => void }) => (
  <Card style={{ backgroundColor: color.yellow, gap: 10 }}><Text weight="bold" size={20}>{title}</Text><Button label={action} height={48} onPress={onPress} /></Card>
);

export function HomeScreen() {
  const router = useRouter(), { nest, date, view } = useMoney(), { me, partner } = nest, { top } = useSafeAreaInsets(), { width } = useWindowDimensions(), size = useSize(), desk = size === 'desk', focused = useIsFocused(), { time, kiss } = useKiss(focused && partner !== null);
  const { goals, notes, events, ledger } = useHome(), { coming } = useDates(), special = coming.find(({ kind }) => kind === 'special'), plan = coming.find(({ kind }) => kind === 'plan'), message = latestFrom(notes, partner?.userId, date)?.body, { shown } = useStreak(), still = useStill(), alive = focused && !still, crowned = shown.includes('coronas');
  useWelcomePartner();
  const plume = plumes[me.bird.color], next = view.pending[0], header = Math.max(top, 20), tight = width < NARROW, planLook = plan ? itemLook(plan.item, nest) : { icon: 'corazon', title: 'Sin planes todavía' };
  // El dibujo se encoge con la pantalla y el globito no: el nido baja lo necesario para que no tape a los pajaritos.
  const nestY = ((header + 136) * 390) / width + 110, tile = [styles.tile, tight && { paddingHorizontal: 12 }], big = tight ? 20 : 23, small = tight ? 13 : 15;
  const visit = (day?: IsoDate) => () => router.navigate({ pathname: '/dates', params: day ? { day, at: String(Date.now()) } : {} });
  const label = partner ? 'Los dos pajaritos en su nido' : 'Tu pajarito espera a su pareja', birds = partner ? <Couple alive={alive} mine={plume} theirs={plumes[partner.bird.color]} time={time} crowned={crowned} /> : <><NestBird x={136} y={236} plume={plume} alive={alive} crowned={crowned} /><PeekingEgg x={256} y={240} flip look={EGG_YELLOW} /></>;
  const inside = <><BackDecor shown={shown} alive={alive} />{birds}</>, extras = { far: <FarDecor shown={shown} />, front: <FrontDecor shown={shown} alive={alive} /> };
  const heading = (
    <View style={[styles.top, { top: desk ? 26 : header + 6 }, desk && { left: 30 }]}>
      <View style={{ flex: 1 }}><Text weight="bold" size={desk ? 32 : 36} accessibilityRole="header">{desk ? longDate(date) : 'Quenido'}</Text>{desk ? null : <Text weight="medium">{longDate(date)}</Text>}</View>
      {desk ? null : (
        <Pressable accessibilityRole="button" accessibilityLabel="Mi perfil" onPress={() => router.push('/profile')} hitSlop={6} style={({ pressed }) => [styles.profile, pressed && styles.pressed]}>
          <View style={[styles.photo, { backgroundColor: plume.belly }]}><View style={styles.bird}><BirdIcon plume={plume} size={56} /></View></View>
          <Text weight="semibold" tone={color.white} maxFontSizeMultiplier={1.1}>Perfil</Text>
        </Pressable>
      )}
    </View>
  );
  const bubble = <Pressable accessibilityRole="button" accessibilityHint="Abre las noticas" onPress={() => router.navigate('/notes')} style={[styles.bubble, size === 'phone' ? { position: 'absolute', left: 22, top: header + 74, width: 232 } : styles.near]}><Text size={15} numberOfLines={size === 'phone' ? 2 : 4} maxFontSizeMultiplier={1.15}>{message ?? 'Hoy no hay noticas nuevas'}</Text></Pressable>;
  const { services: { sounds } } = useSession(), peck = () => { if (kiss()) sounds.play('kiss', KISS_NEARS); };
  const touch = (place: ViewStyle) => (partner ? <Pressable accessibilityRole="button" accessibilityLabel="Que se den un besito" onPress={peck} style={[styles.touch, place]} /> : null);
  const art = size === 'phone' ? (
    <View><Scene height={nestY + 84} nestY={nestY} scale={1} sun={[254, header + 34]} label={label} {...extras}>{inside}</Scene>{touch({ left: '17%', right: '17%', top: `${((nestY - 100) / (nestY + 84)) * 100}%` })}{heading}{bubble}<StreakPill style={styles.pill} /></View>
  ) : (
    <View style={[styles.hero, desk && styles.framed]}>
      <Stage.Provider value={0}><Scene height={300} nestY={222} scale={0.95} sun={[desk ? 420 : 396, 72]} clear label={label} {...extras}>{inside}</Scene></Stage.Provider>
      {touch({ left: '50%', width: 270, marginLeft: -135, top: 130 })}{heading}<View pointerEvents="box-none" style={styles.left}>{bubble}</View><StreakPill style={[styles.pill, desk && { right: 20, bottom: 20 }]} />
    </View>
  );
  const money = (
    <>
      {partner ? null : <Prompt title="Falta tu pareja en el nido" action="Invitar a mi pareja" onPress={() => router.push('/profile')} />}
      {!me.income ? <Prompt title="¿Cuánto te entra al mes?" action="Poner mi ingreso" onPress={() => router.push('/edit-profile')} /> : null}
      {events.length || ledger.bills.length ? <ReminderOffer /> : null}
      <View style={{ flexDirection: 'row', gap: desk ? 16 : 12 }}>
        <SavingTile title="Ahorro de los dos" value={formatMoney(totalSaved(goals))} small={small} big={big} style={tile} onPress={() => router.navigate('/goals')} />
        {special?.item.type === 'event' && special.item.event.anniversary ? <LoveTile title={itemLook(special.item, nest).title} value={awayText(special.daysLeft)} small={small} big={big} style={tile} onPress={visit(special.date)} /> : (
          <Pressable accessibilityRole="button" onPress={visit(special?.date)} style={[tile, { backgroundColor: color.blue }]}>
            <Text size={small} tone={color.white} numberOfLines={1}>{special ? itemLook(special.item, nest).title : 'Fecha especial'}</Text><Text weight="bold" size={big} tone={color.white} numberOfLines={1} style={{ marginTop: 4 }}>{special ? awayText(special.daysLeft) : 'Agregar'}</Text>
          </Pressable>
        )}
      </View>
    </>
  );
  const plans = (
    <>
      <Pressable accessibilityRole="button" onPress={visit(plan?.date)} style={styles.plan}>
        <PlanNest icon={planLook.icon} />
        <View style={{ flex: 1 }}><Text size={15} tone={color.soft}>Próximo plan</Text><Text weight="bold" size={21} style={{ lineHeight: 24 }}>{planLook.title}</Text><Text size={15} style={{ marginTop: 3 }}>{plan ? comingDate(plan, date) : 'Agrega uno en Fechas'}</Text></View>
      </Pressable>
      {next ? <NextBill bill={next} nest={nest} now={date} /> : null}
      <NextJob />
    </>
  );
  const actions = (
    <View style={{ flexDirection: 'row', gap: 10 }}>
      <Button label="Anotar gasto" height={52} style={styles.half} onPress={() => router.push('/movement')} />
      <Button label="Ingreso extra" look="mint" height={52} style={styles.half} onPress={() => router.push({ pathname: '/movement', params: { flow: 'in' } })} />
    </View>
  );
  return <Page art={art}>{desk ? <Columns left={<>{money}{actions}</>} right={plans} /> : <>{money}{plans}{actions}</>}</Page>;
}

const styles = StyleSheet.create({
  top: { position: 'absolute', left: 22, right: 16, flexDirection: 'row', alignItems: 'flex-start' },
  profile: { flexDirection: 'row', alignItems: 'center', gap: 7, height: 48, paddingLeft: 5, paddingRight: 15, borderRadius: 24, backgroundColor: color.blue, boxShadow: depth.raised },
  pressed: { transform: [{ translateY: 4 }], boxShadow: depth.sunk },
  photo: { width: 38, height: 38, borderRadius: 19, overflow: 'hidden' },
  bird: { position: 'absolute', left: -12, top: 0 },
  bubble: { paddingVertical: 11, paddingHorizontal: 16, borderRadius: 22, borderBottomLeftRadius: 6, backgroundColor: color.white },
  touch: { position: 'absolute', bottom: 0 },
  pill: { position: 'absolute', right: 10, bottom: 10 },
  near: { maxWidth: 250, borderBottomLeftRadius: 22, borderBottomRightRadius: 6 },
  left: { position: 'absolute', left: 28, right: '50%', top: 116, marginRight: 158, alignItems: 'flex-end' },
  hero: { height: 330 },
  framed: { borderRadius: 32, overflow: 'hidden' },
  plan: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12, paddingLeft: 12, paddingRight: 16, borderRadius: 28, backgroundColor: color.white },
  tile: { flex: 1, paddingVertical: 14, paddingHorizontal: 16, borderRadius: 28 },
  half: { flex: 1, paddingHorizontal: 8 },
});

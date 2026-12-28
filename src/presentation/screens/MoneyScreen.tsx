import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { belongsTo, type Source } from '../../domain/money/ledger';
import { formatMoney } from '../../domain/money/money';
import { newestFirst, urgentFirst } from '../../domain/money/overview';
import { sameMonth } from '../../domain/calendar/dates';
import { BirdIcon } from '../art/Bird';
import { GoalEgg } from '../art/GoalEgg';
import { Page } from '../components/layout';
import { BillRow, MovementRow, PurseCard } from '../components/money';
import { Slide } from '../components/motion';
import { Button, Card, GEAR, PLUS, RoundButton, Segment, Text } from '../components/ui';
import { BILLS } from '../copy/money';
import { useMoney } from '../session/useMoney';
import { color, plumes } from '../theme/theme';

const FEW = 4;

export function MoneyScreen() {
  const router = useRouter(), params = useLocalSearchParams<{ source?: string }>(), { nest, ledger, date, view } = useMoney(), { me, partner, plan } = nest;
  const asked: Source = params.source === 'own' ? 'own' : 'shared', [source, setSource] = useState<Source>(asked), [seen, setSeen] = useState(params.source);
  if (seen !== params.source) { setSeen(params.source); setSource(asked); }
  const shared = source === 'shared', plume = plumes[me.bird.color], other = plumes[partner?.bird.color ?? 'gris'], purse = view.purses[source];
  const recent = newestFirst(ledger.movements.filter((m) => belongsTo(m, source, me.userId) && sameMonth(m.movedOn, date))).slice(0, FEW);
  const bills = view.bills.filter((bill) => bill.personal === !shared), unpaid = urgentFirst(bills.filter((bill) => !bill.payment)).slice(0, FEW), pending = view.pending.length;
  const add = (flow: 'in' | 'out') => () => router.push({ pathname: '/movement', params: { flow, source } });
  const at = shared ? 0 : 1, missingPlan = shared ? !plan.homeAmount : !me.income;

  const short = !missingPlan && view.split.missing > 0;

  const payments = (
    <Card style={styles.card}>
      <View style={styles.between}>
        <View style={{ flex: 1 }}><Text weight="bold" size={20} accessibilityRole="header">{BILLS[source].title}</Text><Text size={14} tone={color.soft}>{BILLS[source].note}</Text></View>
        <RoundButton label={shared ? 'Agregar un pago del hogar' : 'Agregar un pago mío'} d={PLUS} size={44} back={color.blush} onPress={() => router.push({ pathname: '/bill', params: { source } })} />
      </View>
      {!bills.length ? <Text tone={color.soft} style={{ marginVertical: 10 }}>{shared ? 'Agrega el arriendo, los servicios y lo que paguen cada mes.' : 'Agrega aquí lo que pagas tú cada mes, como el gimnasio.'}</Text> : null}
      {shared && bills.length > 0 && purse.due === 0 ? <View style={styles.allDone}><Text weight="semibold" tone="#0c4a38">¡Todo al día! No queda nada por pagar este mes.</Text></View> : null}
      {(shared ? unpaid : bills).map((bill) => <BillRow key={bill.id} bill={bill} nest={nest} now={date} />)}
      {view.bills.length ? <Button label={`Ver todos${pending ? ` (${pending} ${pending === 1 ? 'pendiente' : 'pendientes'})` : ''}`} look="ghost" height={46} style={{ marginTop: 6 }} onPress={() => router.push('/bills')} /> : null}
    </Card>
  );
  const movements = (
    <Card style={styles.card}>
      <Text weight="bold" size={20} accessibilityRole="header" style={{ marginBottom: 4 }}>{shared ? 'Movimientos del fondo' : 'Mi historial'}</Text>
      {recent.length ? recent.map((m) => <MovementRow key={m.id} movement={m} nest={nest} now={date} />) : <Text tone={color.soft} style={{ marginVertical: 8 }}>Este mes no hay movimientos todavía.</Text>}
      <Button label={shared ? 'Ver historial' : 'Ver todo el historial'} look="ghost" height={46} style={{ marginTop: 6 }} onPress={() => router.push({ pathname: '/history', params: { source } })} />
    </Card>
  );
  return (
    <Page>
      <View style={styles.between}>
        <Slide at={at} style={{ flex: 1 }}><Text weight="bold" size={34} accessibilityRole="header">{shared ? 'Nuestra plata' : 'Lo mío'}</Text></Slide>
        {shared ? <RoundButton label="Cómo repartimos" d={GEAR} onPress={() => router.push('/split')} /> : null}
        <RoundButton label="Anotar un gasto" d={PLUS} back={color.blue} stroke={color.white} onPress={add('out')} />
      </View>
      <Segment options={[['shared', 'De los dos'], ['own', 'Lo mío']]} value={source} onPick={setSource} size={16} />
      <Slide at={at} style={{ gap: 12 }}>
        {missingPlan ? (
          <Card style={{ backgroundColor: color.yellow, gap: 10 }}>
            <Text weight="bold" size={20}>{shared ? 'Primero armen el fondo' : 'Primero pon tu ingreso'}</Text>
            <Text>{shared ? 'Decidan cuánto dejan cada mes para el hogar y para ahorrar. Lo que sobra se reparte.' : 'Con eso sabemos cuánto te toca para ti cada mes.'}</Text>
            <Button label={shared ? 'Armar el fondo' : 'Poner mi ingreso'} height={48} onPress={() => router.push(shared ? '/split' : '/edit-profile')} />
          </Card>
        ) : null}
        {short ? (
          <Card style={{ gap: 10 }}>
            <Text weight="semibold" tone={color.danger}>El reparto pasa lo que entra al mes: faltan {formatMoney(view.split.missing)}.</Text>
            <Button label="Ajustar el reparto" look="ghost" height={46} onPress={() => router.push('/split')} />
          </Card>
        ) : null}
        {shared
          ? <PurseCard purse={purse} title="Nos queda en el fondo" overTitle="Nos pasamos del fondo" baseName="del mes" back={color.mint} halo="#c5f1e2" art={<View style={{ flexDirection: 'row', marginRight: 16 }}><BirdIcon plume={plume} size={60} /><View style={{ marginLeft: -10 }}><BirdIcon plume={other} size={60} flip /></View></View>} />
          : <PurseCard purse={purse} title="Me queda para gastar" overTitle="Me pasé de lo mío" baseName="que me tocaron" back={color.yellow} halo="#fff3c4" art={<BirdIcon plume={plume} size={112} flip />} />}
        {shared && (plan.savingAmount || view.saving) ? (
          <Pressable accessibilityRole="button" accessibilityHint="Abre las metas" onPress={() => router.navigate('/goals')} style={styles.saving}>
            <GoalEgg accessory="nada" color="#ffd63d" percent={55} width={38} />
            <View style={{ flex: 1 }}><Text weight="semibold">Para los huevitos</Text><Text size={14} tone={color.soft}>{view.saving ? 'Lo de ahorrar que falta por poner' : 'Ya pusieron todo lo de ahorrar'}</Text></View>
            <Text weight="bold" size={18}>{formatMoney(view.saving)}</Text>
          </Pressable>
        ) : null}
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button label="Anotar gasto" height={48} style={styles.half} onPress={add('out')} /><Button label="Ingreso extra" look={shared ? 'yellow' : 'mint'} height={48} style={styles.half} onPress={add('in')} />
        </View>
        {shared ? <>{payments}{movements}</> : <>{movements}{payments}</>}
      </Slide>
    </Page>
  );
}

const styles = StyleSheet.create({
  between: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  half: { flex: 1, paddingHorizontal: 8 },
  saving: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, paddingLeft: 14, paddingRight: 18, borderRadius: 28, backgroundColor: color.white },
  card: { padding: 14 },
  allDone: { marginVertical: 8, padding: 14, borderRadius: 20, backgroundColor: '#c5f1e2' },
});

import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { longDate, monthName, monthTitle, shiftMonth } from '../../domain/calendar/dates';
import { formatMoney } from '../../domain/money/money';
import { monthOf, monthPage } from '../../domain/money/overview';
import type { Failure } from '../../domain/shared/result';
import { Sheet } from '../components/layout';
import { LoadingBird } from '../components/LoadingBird';
import { MovementRow } from '../components/money';
import { Slide } from '../components/motion';
import { BACK, Button, Card, NEXT, RoundButton, Text } from '../components/ui';
import { errorText } from '../copy/errors';
import { useArchive } from '../session/ArchiveProvider';
import { useMoney } from '../session/useMoney';
import { color, plumes } from '../theme/theme';

export function HistoryScreen() {
  const own = useLocalSearchParams<{ source?: string }>().source === 'own', source = own ? 'own' : 'shared', { money, nest, ledger, date } = useMoney(), { months, keep } = useArchive();
  const now = monthOf(date), [view, setView] = useState(now), [failure, setFailure] = useState<Failure | null>(null), key = `${view.year}-${view.month}`, current = view.year === now.year && view.month === now.month;
  const load = useCallback(async () => {
    const found = await money.history(view.year, view.month);
    setFailure(found.ok ? null : found);
    if (found.ok) keep(key, found.value);
  }, [money, keep, key, view.year, view.month]);
  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const list = current ? ledger.movements : months[key], page = list ? monthPage(list, source, nest.me.userId, view.year, view.month) : null, last = monthName(shiftMonth(view.year, view.month, -1).month);
  const turn = (by: number) => () => { setFailure(null); setView(shiftMonth(view.year, view.month, by)); };
  const change = page?.change ?? null;
  return (
    <Sheet title={own ? 'Mi historial' : 'Historial del fondo'}>
      <View style={styles.bar}>
        <RoundButton label="Mes anterior" d={BACK} size={44} onPress={turn(-1)} />
        <Text weight="bold" size={20} accessibilityRole="header">{monthTitle(view.year, view.month)}</Text>
        {current ? <View style={{ width: 44 }} /> : <RoundButton label="Mes siguiente" d={NEXT} size={44} onPress={turn(1)} />}
      </View>
      <Slide at={view.year * 12 + view.month} style={{ gap: 14 }}>{page ? (
        <>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={[styles.tile, { backgroundColor: color.yellow }]}><Text size={15}>{own ? 'Salió de lo mío' : 'Salió del fondo'}</Text><Text weight="bold" size={22} adjustsFontSizeToFit numberOfLines={1}>{formatMoney(page.spent)}</Text></View>
            <View style={[styles.tile, { backgroundColor: color.mint }]}><Text size={15}>Ingresos extra</Text><Text weight="bold" size={22} adjustsFontSizeToFit numberOfLines={1}>{formatMoney(page.extra)}</Text></View>
          </View>
          {change === null ? null : <Text size={15} style={{ marginHorizontal: 4 }}>{change === 0 ? `Salió lo mismo que en ${last}` : `Salieron ${formatMoney(Math.abs(change))} ${change < 0 ? 'menos' : 'más'} que en ${last}`}.</Text>}
          {page.days.length ? page.days.map(({ date: day, items }) => (
            <Card key={day} style={{ paddingVertical: 10, paddingHorizontal: 14 }}>
              <Text weight="semibold" size={15} tone={color.soft}>{day === date ? 'Hoy' : longDate(day)}</Text>
              {items.map((m) => <MovementRow key={m.id} movement={m} nest={nest} now={date} hideDay />)}
            </Card>
          )) : <Card><Text>Este mes no hay movimientos.</Text></Card>}
        </>
      ) : failure ? <Card style={{ gap: 12 }}><Text>{errorText(failure)}</Text><Button label="Intentar otra vez" height={48} onPress={() => void load()} /></Card>
        : <LoadingBird size={84} plume={plumes[nest.me.bird.color]} />}</Slide>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  tile: { flex: 1, paddingVertical: 12, paddingHorizontal: 16, borderRadius: 24 },
});

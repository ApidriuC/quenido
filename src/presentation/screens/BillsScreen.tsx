import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { formatMoney } from '../../domain/money/money';
import { urgentFirst } from '../../domain/money/overview';
import { Sheet } from '../components/layout';
import { BillRow } from '../components/money';
import { Button, Card, Text } from '../components/ui';
import { BILLS } from '../copy/money';
import { useMoney } from '../session/useMoney';
import { color } from '../theme/theme';

export function BillsScreen() {
  const router = useRouter(), { nest, date, view } = useMoney(), { bills, pending, purses } = view;
  const groups = [
    { ...BILLS.shared, list: urgentFirst(pending.filter((bill) => !bill.personal)) },
    { ...BILLS.own, list: urgentFirst(pending.filter((bill) => bill.personal)) },
    { title: 'Ya pagados', note: '', list: bills.filter((bill) => bill.payment) },
  ];
  return (
    <Sheet title="Todos los pagos">
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, borderRadius: 24, backgroundColor: color.yellow }}>
        <View style={{ flex: 1 }}><Text weight="bold" size={24}>{formatMoney(purses.shared.due + purses.own.due)}</Text><Text size={15}>por pagar este mes</Text></View>
        <Button label="Agregar" height={44} onPress={() => router.push('/bill')} />
      </Card>
      {bills.length ? null : <Text style={{ marginHorizontal: 4 }}>Todavía no hay pagos. Agrega el primero.</Text>}
      {groups.map(({ title, note, list }) => (list.length ? (
        <Card key={title} style={{ paddingVertical: 10, paddingHorizontal: 12 }}>
          <Text weight="bold" size={18} accessibilityRole="header">{title}</Text>{note ? <Text size={14} tone={color.soft}>{note}</Text> : null}
          {list.map((bill) => <BillRow key={bill.id} bill={bill} nest={nest} now={date} edit />)}
        </Card>
      ) : null))}
    </Sheet>
  );
}

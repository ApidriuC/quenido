import { useRouter } from 'expo-router';
import { useState } from 'react';
import { sameMonth } from '../../domain/calendar/dates';
import { missingThings, purchaseDraft, type Purchase } from '../../domain/market/market';
import { checkMovement } from '../../domain/money/forms';
import { formatMoney } from '../../domain/money/money';
import { leftAfter } from '../../domain/money/overview';
import { hasFund } from '../../domain/money/split';
import { DateField } from '../components/calendar';
import { Sheet } from '../components/layout';
import { AmountField, SourcePicker } from '../components/money';
import { Card, Text } from '../components/ui';
import { boughtText, countThings } from '../copy/market';
import { useCheer } from '../session/CheerProvider';
import { useMarket } from '../session/MarketProvider';
import { useSession } from '../session/SessionProvider';
import { useAction } from '../session/useAction';
import { useMoney } from '../session/useMoney';
import { color, plumes } from '../theme/theme';

export function PurchaseScreen() {
  const router = useRouter(), { market } = useSession().services, { things, settled } = useMarket(), { nest, ledger, date, view, saveAndLook } = useMoney(), cheer = useCheer(), [id] = useState(market.newId);
  const [purchase, setPurchase] = useState<Purchase>(() => ({ amount: 0, source: hasFund(nest.plan) ? 'shared' : 'own', movedOn: date })), draft = purchaseDraft(purchase), form = useAction(() => checkMovement(draft, date));
  const change = (part: Partial<Purchase>) => setPurchase((now) => ({ ...now, ...part })), bought = things.filter((thing) => thing.got), ids = bought.map((thing) => thing.id), missing = missingThings(things).length;
  const save = () => form.run(() => saveAndLook(async () => { await settled(); return market.buy(id, purchase, ids); }, { gone: ids }), () => { cheer(`¡Mercado de ${formatMoney(purchase.amount)} anotado!`, 'coin'); router.back(); });
  const after = purchase.amount && sameMonth(purchase.movedOn, date) ? leftAfter(nest, ledger, date, draft, id)[purchase.source] : null;
  return (
    <Sheet title="¿Cuánto costó?" form={form} save="Guardar compra" onSave={() => void save()}>
      <Card style={{ backgroundColor: color.yellow }}>
        <Text weight="bold" size={18}>{bought.length ? `Compraron ${countThings(bought.length)}` : 'No han marcado nada'}</Text>
        <Text>{boughtText(bought.map((thing) => thing.name), missing)}</Text>
      </Card>
      <AmountField label="Total de la compra" big value={purchase.amount} onChange={(amount) => change({ amount })} />
      <DateField value={purchase.movedOn} now={date} plume={plumes[nest.me.bird.color]} onChange={(movedOn) => change({ movedOn })} />
      <SourcePicker label="¿De dónde salió?" value={purchase.source} onPick={(source) => change({ source })} after={after}
        notes={{ shared: `Tiene ${formatMoney(view.purses.shared.left)}`, own: `Tengo ${formatMoney(view.purses.own.left)}` }} />
      {purchase.source === 'own' && nest.partner ? <Text size={15} tone={color.soft} style={{ marginHorizontal: 4 }}>Tu pareja también ve esta compra, porque es de la casa.</Text> : null}
    </Sheet>
  );
}

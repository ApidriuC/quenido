import { useIsFocused, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { monthName, parts } from '../../domain/calendar/dates';
import { MAX_THING, byAisle, checkWant, marketSpending, missingThings, usualThings, type Thing } from '../../domain/market/market';
import { formatMoney, parseMoney } from '../../domain/money/money';
import { BirdIcon } from '../art/Bird';
import { CartBird } from '../art/CartBird';
import { Field, onSpace } from '../components/fields';
import { FormFields } from '../components/form';
import { Columns, Page } from '../components/layout';
import { Bar, MovementRow, NARROW } from '../components/money';
import { Slide } from '../components/motion';
import { Button, Card, ErrorText, Glyph, Label, PEN, PLUS, RoundButton, Segment, TICK, Text } from '../components/ui';
import { useSize } from '../components/useSize';
import { aisleName, leftText } from '../copy/market';
import { ownerName } from '../copy/money';
import { useCheer } from '../session/CheerProvider';
import { useMarket } from '../session/MarketProvider';
import { useHome, useNest, useSession } from '../session/SessionProvider';
import { useAction } from '../session/useAction';
import { useSaving } from '../session/useSaving';
import { color, plumes } from '../theme/theme';

const FEW = 8;

function ThingRow({ thing, onFlip }: { thing: Thing; onFlip: () => void }) {
  const router = useRouter(), nest = useNest(), { me, partner } = nest, { id, name, quantity, got, addedBy } = thing, bird = [me, partner].find((member) => member?.userId === addedBy)?.bird;
  return (
    <View style={styles.row}>
      <Pressable role="checkbox" aria-checked={got} accessibilityLabel={[name, quantity, bird && `anotado por ${ownerName(addedBy, nest)}`].filter(Boolean).join(', ')} onPress={onFlip} {...onSpace(onFlip)} style={styles.thing}>
        <View style={[styles.box, got && styles.got]}>{got ? <Glyph d={TICK} size={18} width={3.4} /> : null}</View>
        <Text style={{ flex: 1 }}><Text weight="semibold" tone={got ? color.soft : color.ink} style={got && { textDecorationLine: 'line-through' }}>{name}</Text>{quantity ? <Text size={15} tone={color.soft}>{`  ${quantity}`}</Text> : null}</Text>
        {bird ? <BirdIcon plume={plumes[bird.color]} size={32} flip /> : null}
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={`Editar ${name}`} onPress={() => router.push({ pathname: '/thing', params: { id } })} style={styles.pen}><Glyph d={PEN} size={18} stroke={color.soft} /></Pressable>
    </View>
  );
}

function ShoppingList() {
  const { services: { sounds } } = useSession(), { things, error, add, flip } = useMarket(), [want, setWant] = useState(''), form = useAction(() => checkWant(want, things)), usual = usualThings(things).slice(0, useWindowDimensions().width < NARROW ? 3 : 4);
  const send = () => void form.run(() => add(want), () => setWant('')), check = (thing: Thing) => { if (!thing.got) sounds.play('tick'); flip(thing); };
  return (
    <FormFields form={form}>
      <Field label="¿Qué falta en la casa?" name="want" placeholder="Ej.: leche, 2" autoComplete="off" maxLength={MAX_THING} value={want} onChangeText={setWant} onSubmitEditing={send} submitBehavior="submit" returnKeyType="done" style={{ marginRight: 56 }}
        right={<View style={styles.plus}><RoundButton label="Agregar a la lista" d={PLUS} back={color.blue} stroke={color.white} onPress={send} /></View>} />
      <ErrorText>{error}</ErrorText>
      {usual.length ? (
        <View>
          <Label>Lo de siempre</Label>
          <View style={styles.usual}>{usual.map((name) => <Button key={name} label={`+ ${name}`} spoken={`Agregar ${name.toLowerCase()} a la lista`} look="yellow" height={44} style={{ paddingHorizontal: 14 }} onPress={() => void add(name)} />)}</View>
        </View>
      ) : null}
      {things.length ? null : <Card><Text>Cuando se acabe algo, anótalo aquí y los dos lo ven.</Text></Card>}
      {byAisle(things).map((group) => (
        <Card key={group.aisle} style={styles.aisle}>
          <Text weight="semibold" size={15} tone={color.soft} accessibilityRole="header">{aisleName(group.aisle)}</Text>
          {group.things.map((thing) => <ThingRow key={thing.id} thing={thing} onFlip={() => check(thing)} />)}
        </Card>
      ))}
    </FormFields>
  );
}

function Tile({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return <View style={styles.tile}><Text size={14} tone={tone}>{label}</Text><Text weight="bold" size={18} tone={tone}>{value}</Text></View>;
}

function Spending() {
  const { services: { market }, date } = useSession(), { nest, ledger: { movements }, market: { budget } } = useHome(), saveAndLook = useSaving(), cheer = useCheer(), [typed, setTyped] = useState<number | null>(null), form = useAction();
  const { purchases, spent, before, lastMonth, left, part } = marketSpending(movements, budget, date), over = left !== null && left < 0, wanted = typed ?? budget, changed = wanted !== budget;
  const save = () => { if (changed) void form.run(() => saveAndLook(() => market.saveBudget(nest.id, wanted), { stays: true }), () => { setTyped(null); cheer('¡Tope guardado!'); }); };
  return (
    <>
      <View style={styles.spent}>
        <Text>Mercado de {monthName(parts(date).month)}</Text>
        <Text weight="bold" size={36} style={{ marginTop: 2, marginBottom: 14 }} adjustsFontSizeToFit numberOfLines={1}>{formatMoney(spent)}</Text>
        <Bar value={part} tone={over ? color.danger : color.blue} />
        <Text size={15} style={{ marginTop: 8 }}>{budget ? `De ${formatMoney(budget)} que piensan gastar` : 'Todavía no tienen tope'}</Text>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
          {left === null ? null : <Tile label={over ? 'Se pasaron por' : 'Les quedan'} value={formatMoney(Math.abs(left))} tone={over ? color.danger : color.ink} />}
          <Tile label={`En ${monthName(parts(lastMonth).month)}`} value={formatMoney(before)} />
        </View>
      </View>
      <Card style={{ padding: 14, gap: 10 }}>
        <FormFields form={form}><Field label="¿Cuánto quieren gastar al mes?" name="budget" placeholder="$0" keyboardType="number-pad" inputMode="numeric" autoComplete="off" maxLength={14} value={wanted ? formatMoney(wanted) : ''} onChangeText={(text) => setTyped(parseMoney(text))} onSubmitEditing={save} style={{ borderColor: color.blush, backgroundColor: color.blush }} /></FormFields>
        <ErrorText>{form.error}</ErrorText>
        {changed ? <Button label="Guardar tope" height={46} busy={form.busy} onPress={save} /> : null}
      </Card>
      <Card style={{ padding: 14 }}>
        <Text weight="bold" size={20} accessibilityRole="header" style={{ marginBottom: 4 }}>Compras anteriores</Text>
        {purchases.length ? purchases.slice(0, FEW).map((movement) => <MovementRow key={movement.id} movement={movement} nest={nest} now={date} />) : <Text tone={color.soft} style={{ marginVertical: 8 }}>Aquí van a quedar los mercados que anoten.</Text>}
      </Card>
    </>
  );
}

export function MarketScreen() {
  const router = useRouter(), focused = useIsFocused(), desk = useSize() === 'desk', { me } = useNest(), { things } = useMarket(), [view, setView] = useState<'list' | 'spent'>('list'), listing = desk || view === 'list';
  return (
    <Page foot={listing && things.length ? <Button label="Ya compramos" height={54} onPress={() => router.push('/purchase')} /> : null}>
      <View style={styles.head}>
        <View style={{ flex: 1 }}><Text weight="bold" size={34} accessibilityRole="header">Mercado</Text><Text size={15} style={{ marginTop: 4 }}>{listing ? leftText(missingThings(things).length, things.length) : 'Lo que llevan este mes'}</Text></View>
        <CartBird plume={plumes[me.bird.color]} width={114} alive={focused} />
      </View>
      {desk ? <Columns left={<ShoppingList />} right={<Spending />} /> : (
        <>
          <Segment options={[['list', 'La lista'], ['spent', 'Lo gastado']]} value={view} onPick={setView} size={16} />
          <Slide at={listing ? 0 : 1} style={{ gap: 12 }}>{listing ? <ShoppingList /> : <Spending />}</Slide>
        </>
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  plus: { position: 'absolute', right: 0, bottom: 0 },
  usual: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  aisle: { paddingTop: 10, paddingBottom: 6, paddingLeft: 14, paddingRight: 4 },
  row: { flexDirection: 'row', alignItems: 'center' },
  thing: { flex: 1, minHeight: 46, flexDirection: 'row', alignItems: 'center', gap: 12 },
  box: { width: 28, height: 28, borderWidth: 2.5, borderColor: color.ink, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  got: { borderColor: color.green, backgroundColor: color.green },
  pen: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  spent: { padding: 16, paddingLeft: 18, borderRadius: 28, backgroundColor: color.mint },
  tile: { flex: 1, paddingVertical: 9, paddingHorizontal: 14, borderRadius: 20, backgroundColor: color.white },
});

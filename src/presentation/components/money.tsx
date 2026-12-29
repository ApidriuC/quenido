import { useRouter } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import type { IsoDate } from '../../domain/calendar/dates';
import type { Movement, Source } from '../../domain/money/ledger';
import { formatMoney, parseMoney } from '../../domain/money/money';
import type { BillState, Purse } from '../../domain/money/overview';
import type { Nest } from '../../domain/nest/nest';
import type { FieldName } from '../../domain/shared/result';
import { dueText, movementNote, nearDate, purseText } from '../copy/money';
import { color } from '../theme/theme';
import { Field } from './fields';
import { Chip } from './icons';
import { Label, PEN, RoundButton, Text } from './ui';

export const NARROW = 360;
const GAIN = '#0b6e52', PAID = '#0c4a38', LATE = '#b3123f';

export function Bar({ value, tone = color.blue }: { value: number; tone?: string }) {
  const [width] = useState(() => new Animated.Value(value)), shown = useRef(value);
  useEffect(() => {
    if (shown.current === value) return;
    shown.current = value;
    void AccessibilityInfo.isReduceMotionEnabled().then((still) => (still ? width.setValue(value) : Animated.spring(width, { toValue: value, friction: 7, useNativeDriver: false }).start()));
  }, [value, width]);
  return <View style={styles.track}><Animated.View style={[styles.fill, { backgroundColor: tone, width: width.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'], extrapolate: 'clamp' }) }]} /></View>;
}

type PurseProps = { purse: Purse; title: string; overTitle: string; baseName: string; back: string; halo: string; art: ReactNode };
export function PurseCard({ purse, title, overTitle, baseName, back, halo, art }: PurseProps) {
  const { left, base, carried, extra, due, free } = purse, narrow = useWindowDimensions().width < NARROW;
  return (
    <View style={[styles.purse, { backgroundColor: back }]}>
      <View style={[styles.halo, { backgroundColor: halo }]} aria-hidden>{art}</View>
      <Text>{left < 0 ? overTitle : title}</Text>
      <Text weight="bold" size={narrow ? 29 : 36} style={{ marginTop: 2 }} adjustsFontSizeToFit numberOfLines={1}>{formatMoney(left)}</Text>
      <View style={{ height: 30 }} />
      <Bar value={Math.max(0, Math.min(1, left / Math.max(1, base + extra + carried)))} />
      <Text size={15} style={{ marginTop: 8 }}>{purseText(purse, baseName)}</Text>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
        <View style={styles.tile}><Text size={14}>Por pagar este mes</Text><Text weight="bold" size={18}>{formatMoney(due)}</Text></View>
        <View style={styles.tile}><Text size={14} tone={free < 0 ? color.danger : color.ink}>{free < 0 ? 'Faltaría' : 'Quedaría libre'}</Text><Text weight="bold" size={18} tone={free < 0 ? color.danger : color.ink}>{formatMoney(Math.abs(free))}</Text></View>
      </View>
    </View>
  );
}

const Due = ({ bill, nest, now, size = 14 }: { bill: BillState; nest: Nest; now: IsoDate; size?: number }) => (
  <Text size={size} weight={bill.urgent ? 'semibold' : 'regular'} tone={bill.urgent ? LATE : color.soft}>{dueText(bill, nest, now)}</Text>
);

export function PayButton({ bill, width = 72 }: { bill: BillState; width?: number }) {
  const router = useRouter(), { payment } = bill;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${payment ? 'Ver pago' : 'Registrar pago'}: ${bill.name}`} style={[styles.pay, { width, backgroundColor: payment ? '#c5f1e2' : color.blue }]}
      onPress={() => router.push({ pathname: '/payment', params: payment ? { id: payment.id } : { bill: bill.id } })}>
      <Text weight="semibold" size={15} tone={payment ? PAID : color.white}>{payment ? 'Listo' : 'Pagar'}</Text>
    </Pressable>
  );
}

type BillRowProps = { bill: BillState; nest: Nest; now: IsoDate; edit?: boolean };
export function BillRow({ bill, nest, now, edit = false }: BillRowProps) {
  const router = useRouter(), amount = formatMoney(bill.payment?.amount ?? bill.amount), stacked = useWindowDimensions().width < NARROW || edit;
  return (
    <View style={styles.row}>
      <Chip icon={bill.icon} />
      <View style={{ flex: 1 }}>
        <Text weight="semibold">{bill.name}</Text>
        {stacked ? <Text size={14} tone={color.soft}>{amount}{edit && bill.personal && bill.payment ? ', de lo mío' : ''}</Text> : null}
        <Due bill={bill} nest={nest} now={now} />
      </View>
      {edit ? <RoundButton label={`Editar ${bill.name}`} d={PEN} size={44} back={color.blush} onPress={() => router.push({ pathname: '/bill', params: { id: bill.id } })} /> : stacked ? null : <Text weight="semibold">{amount}</Text>}
      <PayButton bill={bill} />
    </View>
  );
}

export function NextBill({ bill, nest, now }: Omit<BillRowProps, 'edit'>) {
  return (
    <View style={styles.next}>
      <Chip icon={bill.icon} size={44} />
      <View style={{ flex: 1 }}><Text weight="semibold" size={17}>{bill.name} {formatMoney(bill.amount)}</Text><Due bill={bill} nest={nest} now={now} size={15} /></View>
      <PayButton bill={bill} width={76} />
    </View>
  );
}

export function MovementRow({ movement, nest, now, hideDay = false }: { movement: Movement; nest: Nest; now: IsoDate; hideDay?: boolean }) {
  const router = useRouter(), theirs = movement.source === 'own' && movement.ownerId !== nest.me.userId, gain = movement.flow === 'in', note = [hideDay ? '' : nearDate(movement.movedOn, now), movementNote(movement, nest)].filter(Boolean).join(', ');
  return (
    <Pressable accessibilityRole={theirs ? 'text' : 'button'} disabled={theirs} accessibilityLabel={`${movement.name}, ${gain ? 'entraron' : 'salieron'} ${formatMoney(movement.amount)}${note ? `, ${note}` : ''}`} style={styles.row}
      onPress={() => router.push({ pathname: movement.toGoal ? '/contribution' : movement.dueOn ? '/payment' : '/movement', params: { id: movement.id } })}>
      <Chip icon={movement.icon} />
      <View style={{ flex: 1 }}><Text weight="semibold">{movement.name}</Text>{note ? <Text size={14} tone={color.soft}>{note}</Text> : null}</View>
      <Text weight="semibold" tone={gain ? GAIN : color.ink}>{gain ? '+ ' : ''}{formatMoney(movement.amount)}</Text>
    </Pressable>
  );
}

export const AmountField = ({ label, name = 'amount', value, big = false, onChange }: { label: string; name?: FieldName; value: number; big?: boolean; onChange: (amount: number) => void }) => (
  <Field label={label} name={name} placeholder="$0" keyboardType="number-pad" inputMode="numeric" autoComplete="off" maxLength={14} value={value ? formatMoney(value) : ''} onChangeText={(text) => onChange(parseMoney(text))} style={big ? styles.big : undefined} />
);

type SourceProps = { label: string; value: Source; onPick: (source: Source) => void; notes: Record<Source, string>; locked?: Source; after?: number | null; afterText?: string };
export function SourcePicker({ label, value, onPick, notes, locked, after = null, afterText = value === 'shared' ? 'Al fondo le quedan' : 'Me quedan' }: SourceProps) {
  const names: Record<Source, string> = { shared: 'Fondo de los dos', own: 'Lo mío' };
  return (
    <View>
      <Label>{label}</Label>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {(['shared', 'own'] as const).map((id) => {
          const on = value === id, off = locked === id, tone = on ? color.white : color.ink;
          return (
            <Pressable key={id} accessibilityRole="button" accessibilityState={{ selected: on, disabled: off }} disabled={off} onPress={() => onPick(id)} style={[styles.source, { backgroundColor: on ? color.blue : color.white, opacity: off ? 0.55 : 1 }]}>
              <Text weight="semibold" tone={tone}>{names[id]}</Text><Text size={14} tone={tone} style={{ marginTop: 3 }}>{notes[id]}</Text>
            </Pressable>
          );
        })}
      </View>
      {after === null ? null : <Text weight="semibold" tone={after < 0 ? color.danger : color.ink} style={{ marginTop: 10, marginHorizontal: 4 }}>{afterText} {formatMoney(after)}</Text>}
    </View>
  );
}

export function PercentSlider({ value, label, onChange }: { value: number; label: string; onChange: (percent: number) => void }) {
  const track = useRef<ComponentRef<typeof View>>(null), frame = useRef({ left: 0, width: 1 });
  const snap = (percent: number) => onChange(Math.max(0, Math.min(100, Math.round(percent / 5) * 5)));
  const follow = (pageX: number) => snap(((pageX - frame.current.left) / frame.current.width) * 100);
  return (
    <View ref={track} collapsable={false} accessible accessibilityRole="adjustable" accessibilityLabel={label} accessibilityValue={{ min: 0, max: 100, now: value, text: `${value} %` }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={({ nativeEvent }) => snap(value + (nativeEvent.actionName === 'increment' ? 5 : -5))}
      onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true} onResponderTerminationRequest={() => false}
      onResponderGrant={({ nativeEvent: { pageX } }) => track.current?.measureInWindow((left, _, width) => { frame.current = { left: left + KNOB / 2, width: Math.max(1, width - KNOB) }; follow(pageX); })}
      onResponderMove={({ nativeEvent: { pageX } }) => follow(pageX)} style={styles.slider}>
      <View style={styles.rail}><View style={{ width: `${value}%`, height: 12, backgroundColor: color.blue }} /></View>
      <View pointerEvents="none" style={styles.run}><View style={[styles.knob, { left: `${value}%` }]} /></View>
    </View>
  );
}

const KNOB = 34;
const styles = StyleSheet.create({
  track: { height: 14, borderRadius: 7, overflow: 'hidden', backgroundColor: color.white },
  fill: { height: 14, borderRadius: 7 },
  purse: { overflow: 'hidden', padding: 16, paddingLeft: 18, borderRadius: 28 },
  halo: { position: 'absolute', right: -16, top: -14, width: 142, height: 142, borderRadius: 71, alignItems: 'center', justifyContent: 'center' },
  tile: { flex: 1, paddingVertical: 9, paddingHorizontal: 12, borderRadius: 20, backgroundColor: color.white },
  pay: { height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 7 },
  next: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11, paddingHorizontal: 14, borderRadius: 28, backgroundColor: color.white },
  big: { minHeight: 64, borderRadius: 24, fontSize: 34, fontFamily: 'Fredoka_700Bold' },
  source: { flex: 1, paddingVertical: 11, paddingHorizontal: 14, borderRadius: 22 },
  slider: { height: 48, justifyContent: 'center' },
  rail: { height: 12, borderRadius: 6, overflow: 'hidden', marginHorizontal: KNOB / 2, backgroundColor: color.white },
  run: { position: 'absolute', left: 0, right: KNOB, top: 7, height: KNOB },
  knob: { position: 'absolute', width: KNOB, height: KNOB, borderRadius: KNOB / 2, borderWidth: 5, borderColor: color.white, backgroundColor: color.blue },
});

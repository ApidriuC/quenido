import type { ReactNode } from 'react';
import { Animated, Pressable, Text as NativeText, StyleSheet, View, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import { Path, Svg } from 'react-native-svg';
import { color, font } from '../theme/theme';
import { LoadingEggs } from './LoadingEggs';
import { useGlide } from './motion';

type Weight = keyof typeof font;

export function Text({ weight = 'regular', size = 16, tone = color.ink, style, ...rest }: TextProps & { weight?: Weight; size?: number; tone?: string }) {
  return <NativeText maxFontSizeMultiplier={1.35} {...rest} style={[{ fontFamily: font[weight], fontSize: size, lineHeight: Math.round(size * (size > 24 ? 1.1 : 1.35)), color: tone }, style]} />;
}

export const Title = ({ children, note }: { children: ReactNode; note?: ReactNode }) => (
  <View><Text weight="bold" size={32} accessibilityRole="header">{children}</Text>{note ? <Text style={{ marginTop: 8 }}>{note}</Text> : null}</View>
);

export const ErrorText = ({ children }: { children: string }) => (children ? <Text weight="semibold" tone={color.danger} accessibilityLiveRegion="polite" accessibilityRole="alert" style={{ marginHorizontal: 4 }}>{children}</Text> : null);

const LOOKS = {
  primary: { back: color.blue, text: color.white }, white: { back: color.white, text: color.ink },
  warning: { back: color.white, text: color.danger }, ghost: { back: color.blush, text: color.ink }, mint: { back: color.mint, text: color.ink }, yellow: { back: color.yellow, text: color.ink }, danger: { back: color.danger, text: color.white },
};

type ButtonProps = { label: string; spoken?: string; onPress: () => void; look?: keyof typeof LOOKS; busy?: boolean; disabled?: boolean; height?: number; style?: StyleProp<ViewStyle> };

export function Button({ label, spoken, onPress, look = 'primary', busy = false, disabled = false, height = 56, style }: ButtonProps) {
  const { back, text } = LOOKS[look];
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={spoken ?? label} accessibilityState={{ busy, disabled: busy || disabled }} disabled={busy || disabled} onPress={onPress}
      style={({ pressed }) => [styles.button, { minHeight: height, borderRadius: height / 2, backgroundColor: back, opacity: pressed || disabled ? 0.75 : 1 }, style]}>
      {busy ? <LoadingEggs tone={text} /> : <Text weight="semibold" size={height > 50 ? 18 : 16} tone={text}>{label}</Text>}
    </Pressable>
  );
}

export const TextButton = ({ label, onPress, style }: { label: string; onPress: () => void; style?: StyleProp<TextStyle> }) => (
  <Pressable accessibilityRole="button" onPress={onPress} style={styles.link}><Text weight="semibold" style={[{ textDecorationLine: 'underline' }, style]}>{label}</Text></Pressable>
);

export const Glyph = ({ d, size = 22, stroke = color.ink, width = 2.2 }: { d: string; size?: number; stroke?: string; width?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24"><Path d={d} fill="none" stroke={stroke} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" /></Svg>
);

export function RoundButton({ label, d, onPress, back = color.white, stroke = color.ink, size = 48 }: { label: string; d: string; onPress: () => void; back?: string; stroke?: string; size?: number }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={[styles.round, { width: size, height: size, borderRadius: size / 2, backgroundColor: back }]}><Glyph d={d} stroke={stroke} width={2.4} /></Pressable>;
}

export const TICK = 'M5 12.5l4.5 4.5L19 7.5';
export const BACK = 'M15 5l-7 7 7 7', NEXT = 'M9 5l7 7-7 7', PLUS = 'M12 5v14M5 12h14', CLOSE = 'M6 6l12 12M18 6 6 18', PEN = 'M4 20l1-5L16 4l4 4L9 19zM14 6l4 4';
export const GEAR = 'M4 7h9M17 7h3M4 17h3M11 17h9M15 9.5a2.5 2.5 0 1 0 0 -5 2.5 2.5 0 0 0 0 5zM9 19.5a2.5 2.5 0 1 0 0 -5 2.5 2.5 0 0 0 0 5z';

export function Steps({ current }: { current: number }) {
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={`Paso ${current} de 4`} style={styles.steps}>
      {[1, 2, 3, 4].map((n) => <View key={n} style={[styles.step, { backgroundColor: n <= current ? color.yellow : color.blush }]} />)}
    </View>
  );
}

export function TopBar({ onBack, step }: { onBack?: () => void; step?: number }) {
  return <View style={styles.bar}>{onBack ? <RoundButton label="Volver" d={BACK} onPress={onBack} /> : <View />}{step ? <Steps current={step} /> : null}</View>;
}

type Choice<T> = [T, string];
type ChoiceProps<T> = { options: Choice<T>[]; value: T; onPick: (value: T) => void };

function Part({ label, on, size, onPress }: { label: string; on: boolean; size: number; onPress: () => void }) {
  const lit = useGlide(on ? 1 : 0);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: on }} onPress={onPress} style={styles.part}>
      <Text weight="semibold" size={size} numberOfLines={1}>{label}</Text>
      <Animated.View aria-hidden pointerEvents="none" style={[styles.part, styles.lit, { opacity: lit.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 0, 1] }) }]}><Text weight="semibold" size={size} tone={color.white} numberOfLines={1}>{label}</Text></Animated.View>
    </Pressable>
  );
}

export function Segment<T extends string>({ options, value, onPick, size = 15, back = color.white }: ChoiceProps<T> & { size?: number; back?: string }) {
  return <View style={[styles.segment, { backgroundColor: back }]}>{options.map(([id, label]) => <Part key={id} label={label} on={value === id} size={size} onPress={() => onPick(id)} />)}</View>;
}

export function Pills<T extends string>({ options, value, onPick }: ChoiceProps<T>) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {options.map(([id, label]) => (
        <Pressable key={id} accessibilityRole="button" accessibilityState={{ selected: value === id }} onPress={() => onPick(id)} style={[styles.pill, value === id && { backgroundColor: color.blue }]}>
          <Text weight="semibold" size={15} tone={value === id ? color.white : color.ink}>{label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export const Label = ({ children }: { children: string }) => <Text weight="semibold" size={15} style={{ marginHorizontal: 4, marginBottom: 6 }}>{children}</Text>;

export const Card = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) => <View style={[styles.card, style]}>{children}</View>;

export const input = StyleSheet.create({ box: { minHeight: 48, borderWidth: 2, borderColor: color.white, paddingHorizontal: 14, borderRadius: 20, backgroundColor: color.white, color: color.ink, fontFamily: font.medium, fontSize: 16, outlineColor: color.blue } }).box;

const styles = StyleSheet.create({
  button: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  link: { minHeight: 44, justifyContent: 'center', alignSelf: 'center', paddingHorizontal: 8 },
  round: { alignItems: 'center', justifyContent: 'center' },
  steps: { flexDirection: 'row', gap: 6, paddingVertical: 11, paddingHorizontal: 16, borderRadius: 24, backgroundColor: color.white },
  step: { width: 18, height: 22, borderTopLeftRadius: 9, borderTopRightRadius: 9, borderBottomLeftRadius: 8, borderBottomRightRadius: 8 },
  bar: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  segment: { flexDirection: 'row', gap: 4, padding: 4, borderRadius: 25 },
  part: { flexGrow: 1, minHeight: 42, paddingHorizontal: 8, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  lit: { ...StyleSheet.absoluteFill, backgroundColor: color.ink },
  pill: { minHeight: 44, paddingHorizontal: 14, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: color.white },
  card: { backgroundColor: color.white, borderRadius: 28, padding: 16 },
});

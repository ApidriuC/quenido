import { useState, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import { CODE_LENGTH, cleanCode } from '../../domain/account/credentials';
import { BIRD_COLORS, type BirdColor } from '../../domain/nest/nest';
import type { FieldName } from '../../domain/shared/result';
import { color, plumes } from '../theme/theme';
import { FieldIssue, useField, wrongBox } from './form';
import { Glyph, Label, TICK, Text, input as look } from './ui';

const EYE = 'M2.5 12C5 7.5 8.3 5.5 12 5.5S19 7.5 21.5 12C19 16.5 15.7 18.5 12 18.5S5 16.5 2.5 12ZM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z';

// En la web, Pressable solo atiende la barra espaciadora cuando es un botón.
export const onSpace = (toggle: () => void) => (Platform.OS === 'web' ? { onKeyDown: (event: KeyboardEvent) => { if (event.key === ' ') { event.preventDefault(); if (!event.repeat) toggle(); } } } : {}) as object;

type FieldProps = TextInputProps & { label: string; name?: FieldName; right?: ReactNode };

export function Field({ label, name, style, right, onChangeText, ...input }: FieldProps) {
  const { box, wrong, issue, touch } = useField(name);
  return (
    <View ref={box} collapsable={false}>
      <Label>{label}</Label>
      <View>
        <TextInput accessibilityLabel={issue ? `${label}. ${issue}` : label} placeholderTextColor={color.soft} maxFontSizeMultiplier={1.35} {...input}
          onChangeText={(text) => { onChangeText?.(text); touch(); }} style={[look, style, wrong && wrongBox]} />
        {right}
      </View>
      <FieldIssue>{issue}</FieldIssue>
    </View>
  );
}

export const EmailField = (props: TextInputProps) => (
  <Field label="Correo electrónico" name="email" placeholder="nombre@correo.com" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} spellCheck={false} autoComplete="email" textContentType="emailAddress" maxLength={254} {...props} />
);

export function PasswordField({ label, isNew = false, shown, onToggle, ...input }: TextInputProps & { label: string; isNew?: boolean; shown: boolean; onToggle: () => void }) {
  return (
    <Field label={label} name="password" secureTextEntry={!shown} autoCapitalize="none" autoCorrect={false} spellCheck={false} maxLength={72}
      autoComplete={isNew ? 'new-password' : 'current-password'} textContentType={isNew ? 'newPassword' : 'password'} {...input} style={{ paddingRight: 60 }}
      right={
        <Pressable accessibilityRole="button" accessibilityLabel={shown ? 'Ocultar contraseña' : 'Ver contraseña'} onPress={onToggle} style={styles.eye}>
          <Glyph d={shown ? `${EYE}M4 4l16 16` : EYE} size={24} />
        </Pressable>
      } />
  );
}

export function CodeField({ value, onChange, onDone }: { value: string; onChange: (code: string) => void; onDone: () => void }) {
  const [focused, setFocused] = useState(false), { box, wrong, issue, touch } = useField('code');
  return (
    <View ref={box} collapsable={false}>
      <View>
        <TextInput accessibilityLabel={`Código de ${CODE_LENGTH} números`} value={value} onChangeText={(text) => { touch(); onChange(cleanCode(text)); }} onSubmitEditing={onDone} autoFocus
          onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} keyboardType="number-pad" autoComplete="one-time-code" textContentType="oneTimeCode" caretHidden selectionColor="transparent" style={styles.hidden} />
        <View style={styles.code} pointerEvents="none" aria-hidden importantForAccessibility="no-hide-descendants">
          {Array.from({ length: CODE_LENGTH }, (_, i) => (
            <View key={i} style={[styles.digit, { borderColor: focused && i === Math.min(value.length, CODE_LENGTH - 1) ? color.blue : color.white }, wrong && wrongBox]}><Text weight="bold" size={28}>{value[i] ?? ''}</Text></View>
          ))}
        </View>
      </View>
      <FieldIssue>{issue}</FieldIssue>
    </View>
  );
}

export function Check({ name, value, onChange, children }: { name: FieldName; value: boolean; onChange: (value: boolean) => void; children: string }) {
  const { box, wrong, issue, touch } = useField(name), toggle = () => { onChange(!value); touch(); };
  return (
    <View ref={box} collapsable={false}>
      <Pressable role="checkbox" aria-checked={value} accessibilityLabel={issue ? `${children} ${issue}` : children} onPress={toggle} {...onSpace(toggle)} style={styles.check}>
        <View style={[styles.tick, value && styles.ticked, wrong && wrongBox]}>{value ? <Glyph d={TICK} size={20} stroke={color.white} width={3.2} /> : null}</View>
        <Text style={{ flex: 1 }}>{children}</Text>
      </Pressable>
      <FieldIssue>{issue}</FieldIssue>
    </View>
  );
}

export const ColorPicker = ({ value, onPick }: { value: BirdColor; onPick: (value: BirdColor) => void }) => (
  <View style={{ flexDirection: 'row', gap: 5 }}>
    {BIRD_COLORS.map((id) => (
      <Pressable key={id} accessibilityRole="button" accessibilityLabel={plumes[id].label} accessibilityState={{ selected: value === id }} onPress={() => onPick(id)}
        style={[styles.swatch, { backgroundColor: plumes[id].main, borderColor: value === id ? color.ink : color.white }]} />
    ))}
  </View>
);

export const Swatches = ({ options, value, onPick }: { options: [string, string][]; value: string; onPick: (value: string) => void }) => (
  <View style={{ flexDirection: 'row', gap: 8 }}>
    {options.map(([id, label]) => (
      <Pressable key={id} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: value === id }} onPress={() => onPick(id)} style={[styles.pill, { backgroundColor: id, borderColor: value === id ? color.ink : color.white }]} />
    ))}
  </View>
);

const styles = StyleSheet.create({
  eye: { position: 'absolute', right: 2, bottom: 2, width: 44, height: 44, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: color.blush },
  code: { flexDirection: 'row', gap: 5 },
  digit: { flex: 1, height: 66, borderWidth: 4, borderRadius: 20, backgroundColor: color.white, alignItems: 'center', justifyContent: 'center' },
  hidden: { ...StyleSheet.absoluteFill, paddingHorizontal: 20, color: 'transparent', fontSize: 16, outlineStyle: 'solid', outlineWidth: 0 },
  check: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, paddingHorizontal: 4 },
  tick: { width: 32, height: 32, borderWidth: 2, borderColor: color.soft, borderRadius: 11, backgroundColor: color.white, alignItems: 'center', justifyContent: 'center' },
  ticked: { borderColor: color.blue, backgroundColor: color.blue },
  pill: { flex: 1, height: 44, borderWidth: 4, borderRadius: 22 },
  swatch: { flex: 1, height: 48, borderWidth: 4, borderTopLeftRadius: 22, borderTopRightRadius: 22, borderBottomLeftRadius: 18, borderBottomRightRadius: 18 },
});

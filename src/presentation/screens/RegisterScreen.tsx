import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Svg } from 'react-native-svg';
import { MIN_PASSWORD, checkRegistration, cleanPhone, formatPhone } from '../../domain/account/credentials';
import { today } from '../../domain/calendar/dates';
import { EGG_BLUE, EGG_YELLOW, PeekingEgg } from '../art/Egg';
import { Scene } from '../art/Scene';
import { BirthField } from '../components/calendar';
import { Check, EmailField, Field, PasswordField } from '../components/fields';
import { FormScreen } from '../components/layout';
import { Button, ErrorText, Text, TextButton, Title } from '../components/ui';
import { consentText } from '../copy/privacy';
import { color } from '../theme/theme';
import { useSession } from '../session/SessionProvider';
import { useAction } from '../session/useAction';

export function RegisterScreen() {
  const router = useRouter(), { services, setFlow } = useSession(), now = today();
  const [form, setForm] = useState({ fullName: '', email: '', phone: '', birthDate: '', password: '', accepted: false }), [shown, setShown] = useState(false);
  const action = useAction(() => checkRegistration(form, now)), { busy, error, run } = action;
  const set = (key: Exclude<keyof typeof form, 'accepted'>) => (value: string) => setForm((old) => ({ ...old, [key]: value }));
  const submit = () => run(() => services.account.register(form), ({ email, password, fullName, phone, birthDate }) => {
    setFlow({ purpose: 'sign_up', email, password, contact: { fullName, phone, birthDate } });
    router.push('/verify');
  });
  return (
    <FormScreen form={action} onBack={() => router.back()} step={1} gap={12} aside={
      <Scene height={420} nestY={290} scale={1.1} sun={[320, 70]} label="Dos huevitos se miran desde su nido"><PeekingEgg x={138} y={236} look={EGG_BLUE} /><PeekingEgg x={254} y={238} flip look={EGG_YELLOW} /></Scene>
    }>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
        <View style={{ flex: 1 }}><Title note="Cuéntanos quién llega al nido.">Crea tu cuenta</Title></View>
        <Svg width={84} height={88} viewBox="-60 -80 120 146"><PeekingEgg flip look={EGG_BLUE} /></Svg>
      </View>
      <Field label="Nombre" name="fullName" value={form.fullName} onChangeText={set('fullName')} autoComplete="name" textContentType="name" maxLength={60} />
      <EmailField value={form.email} onChangeText={set('email')} />
      <Field label="Celular (opcional)" name="phone" placeholder="300 000 0000" keyboardType="phone-pad" autoComplete="tel" textContentType="telephoneNumber" maxLength={16} value={formatPhone(form.phone)} onChangeText={(text) => set('phone')(cleanPhone(text))} />
      <BirthField now={now} value={form.birthDate} onChange={set('birthDate')} />
      <Text size={15} tone={color.soft} style={{ marginHorizontal: 4, marginTop: -4 }}>Tu pareja verá el día y el mes, no el año.</Text>
      <PasswordField label="Contraseña" isNew shown={shown} onToggle={() => setShown(!shown)} value={form.password} onChangeText={set('password')} />
      <Text size={15} style={{ marginHorizontal: 4, marginTop: -4 }}>Mínimo {MIN_PASSWORD} caracteres, con letras y números.</Text>
      <Check name="privacy" value={form.accepted} onChange={(accepted) => setForm((old) => ({ ...old, accepted }))}>{consentText}</Check>
      <TextButton label="Leer la política de privacidad" onPress={() => router.push('/privacy')} />
      <ErrorText>{error}</ErrorText>
      <Button label="Continuar" busy={busy} onPress={submit} />
    </FormScreen>
  );
}

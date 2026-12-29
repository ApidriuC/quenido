import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { checkSignIn, cleanEmail } from '../../domain/account/credentials';
import { Couple } from '../art/Couple';
import { Scene } from '../art/Scene';
import { EmailField, PasswordField } from '../components/fields';
import { FormScreen } from '../components/layout';
import { Button, ErrorText, Text, TextButton, Title } from '../components/ui';
import { useSession } from '../session/SessionProvider';
import { useAction } from '../session/useAction';
import { plumes } from '../theme/theme';

export function SignInScreen() {
  const router = useRouter(), { services, flow, setFlow } = useSession();
  const renewed = flow?.purpose === 'renewed';
  const [email, setEmail] = useState(renewed ? flow.email : ''), [password, setPassword] = useState(''), [shown, setShown] = useState(false);
  const action = useAction(() => checkSignIn(email, password)), { busy, error, run } = action;
  const submit = () => run(async () => {
    const result = await services.account.signIn(email, password);
    if (result.ok) setFlow(null);
    if (result.ok || result.code !== 'email_unconfirmed') return result;
    const clean = cleanEmail(email);
    await services.account.resendConfirmation(clean);
    setFlow({ purpose: 'sign_up', email: clean, password, contact: flow?.purpose === 'sign_up' && flow.email === clean ? flow.contact : undefined });
    router.push('/verify');
    return result;
  });
  return (
    <FormScreen form={action} onBack={() => (router.canGoBack() ? router.back() : router.replace('/welcome'))} art={
      <Scene height={344} nestY={262} scale={1.1} sun={[304, 60]} label="Los dos pajaritos en su nido"><Couple alive mine={plumes.azul} theirs={plumes.coral} asleep={!shown && password !== ''} /></Scene>
    }>
      <Title note={renewed ? 'Tu contraseña nueva quedó guardada. Entra con ella.' : undefined}>¡Volviste al nido!</Title>
      <EmailField value={email} onChangeText={setEmail} />
      <PasswordField label="Contraseña" shown={shown} onToggle={() => setShown(!shown)} value={password} onChangeText={setPassword} onSubmitEditing={submit} returnKeyType="go" />
      <TextButton label="Olvidé mi contraseña" onPress={() => router.push('/forgot')} />
      <ErrorText>{error}</ErrorText>
      <Button label="Entrar" busy={busy} onPress={submit} />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}><Text>¿Primera vez?</Text><TextButton label="Crear mi cuenta" onPress={() => router.replace('/register')} /></View>
    </FormScreen>
  );
}

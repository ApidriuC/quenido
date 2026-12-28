import { useRouter } from 'expo-router';
import { useState } from 'react';
import { checkEmail, cleanEmail } from '../../domain/account/credentials';
import { MailFlight } from '../art/Scene';
import { EmailField } from '../components/fields';
import { FormScreen } from '../components/layout';
import { Button, ErrorText, Title } from '../components/ui';
import { useSession } from '../session/SessionProvider';
import { useAction } from '../session/useAction';
import { plumes } from '../theme/theme';

export function ForgotScreen() {
  const router = useRouter(), { services, setFlow } = useSession(), [email, setEmail] = useState(''), action = useAction(() => checkEmail(email)), { busy, error, run } = action;
  const submit = () => run(() => services.account.requestReset(email), () => {
    setFlow({ purpose: 'recovery', email: cleanEmail(email) });
    router.push('/verify');
  });
  return (
    <FormScreen form={action} art={<MailFlight plume={plumes.azul} />} onBack={() => router.back()}>
      <Title note="Te enviamos un código para crear una nueva.">Recupera tu contraseña</Title>
      <EmailField value={email} onChangeText={setEmail} onSubmitEditing={submit} returnKeyType="send" />
      <ErrorText>{error}</ErrorText>
      <Button label="Enviar código" busy={busy} onPress={submit} />
    </FormScreen>
  );
}

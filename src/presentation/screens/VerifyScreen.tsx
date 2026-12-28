import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { CODE_LENGTH, checkCode } from '../../domain/account/credentials';
import { MailFlight } from '../art/Scene';
import { CodeField } from '../components/fields';
import { FormScreen } from '../components/layout';
import { Button, ErrorText, Text, TextButton, Title } from '../components/ui';
import { useSession } from '../session/SessionProvider';
import { useAction } from '../session/useAction';
import { plumes } from '../theme/theme';

export function VerifyScreen() {
  const router = useRouter(), { services, flow, setFlow } = useSession();
  const [code, setCode] = useState(''), [note, setNote] = useState(''), action = useAction(() => checkCode(code)), { busy, error, run } = action;
  const email = flow?.email ?? '', signUp = flow?.purpose === 'sign_up' ? flow : null, { account } = services;
  const confirm = (full = code) => {
    setNote('');
    if (signUp) void run(() => account.confirmEmail(email, full, signUp.password), () => setFlow({ ...signUp, password: '' }));
    else void run(() => account.confirmReset(email, full));
  };
  const write = (next: string) => { setCode(next); if (next.length === CODE_LENGTH && next !== code) confirm(next); };
  const resend = () => { setNote(''); void run(() => (signUp ? account.resendConfirmation(email) : account.requestReset(email)), () => { setCode(''); setNote('Listo, te enviamos otro código.'); }); };
  return (
    <FormScreen form={action} art={<MailFlight plume={plumes.azul} />} onBack={() => router.back()} step={signUp ? 2 : undefined}>
      <Title note={<>Enviamos un código de {CODE_LENGTH} números a <Text weight="bold">{email}</Text></>}>Revisa tu correo</Title>
      <CodeField value={code} onChange={write} onDone={() => confirm()} />
      <ErrorText>{error}</ErrorText>
      {note ? <Text weight="semibold" accessibilityLiveRegion="polite" style={{ marginHorizontal: 4 }}>{note}</Text> : null}
      <Button label="Confirmar" busy={busy} onPress={() => confirm()} />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <TextButton label="Enviar otro código" onPress={resend} /><TextButton label="Cambiar correo" onPress={() => router.back()} />
      </View>
      {signUp ? <Text size={15} style={{ textAlign: 'center' }}>Si ya tenías cuenta con este correo, no te llega código: entra con tu contraseña.</Text> : null}
      {services.practice ? <Text size={15} weight="semibold" style={{ textAlign: 'center' }}>Modo de práctica: usa {services.practice.code}.</Text> : null}
    </FormScreen>
  );
}

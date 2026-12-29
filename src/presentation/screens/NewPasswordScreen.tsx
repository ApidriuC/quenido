import { useState } from 'react';
import { MIN_PASSWORD, checkNewPassword } from '../../domain/account/credentials';
import { Couple } from '../art/Couple';
import { Scene } from '../art/Scene';
import { PasswordField } from '../components/fields';
import { FormScreen } from '../components/layout';
import { Button, ErrorText, Text, TextButton, Title } from '../components/ui';
import { useSession } from '../session/SessionProvider';
import { useAction } from '../session/useAction';
import { plumes } from '../theme/theme';

export function NewPasswordScreen() {
  const { services, email, setFlow } = useSession();
  const [password, setPassword] = useState(''), [shown, setShown] = useState(false);
  const action = useAction(() => checkNewPassword(email, password)), { busy, error, run } = action;
  const submit = () => run(async () => {
    setFlow({ purpose: 'renewed', email });
    const saved = await services.account.setNewPassword(email, password);
    if (!saved.ok) setFlow(null);
    return saved;
  });
  return (
    <FormScreen form={action} art={
      <Scene height={344} nestY={262} scale={1.1} sun={[304, 60]} label="Los dos pajaritos en su nido"><Couple alive mine={plumes.azul} theirs={plumes.coral} asleep={!shown && password !== ''} /></Scene>
    }>
      <Title note={`Para ${email}`}>Crea una contraseña nueva</Title>
      <PasswordField label="Contraseña nueva" isNew shown={shown} onToggle={() => setShown(!shown)} value={password} onChangeText={setPassword} onSubmitEditing={submit} />
      <Text size={15} style={{ marginHorizontal: 4, marginTop: -6 }}>Mínimo {MIN_PASSWORD} caracteres, con letras y números. Se cerrará la sesión en todos tus dispositivos.</Text>
      <ErrorText>{error}</ErrorText>
      <Button label="Guardar contraseña" busy={busy} onPress={submit} />
      <TextButton label="Cancelar" onPress={() => void services.account.signOut()} />
    </FormScreen>
  );
}

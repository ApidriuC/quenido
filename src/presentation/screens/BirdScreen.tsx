import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { checkBird } from '../../domain/nest/nest';
import { BrokenShell } from '../art/Egg';
import { NestBird } from '../art/Lively';
import { Scene } from '../art/Scene';
import { ColorPicker, Field } from '../components/fields';
import { FormScreen } from '../components/layout';
import { Button, ErrorText, Title } from '../components/ui';
import { useNest, useSession } from '../session/SessionProvider';
import { useAction } from '../session/useAction';
import { plumes } from '../theme/theme';

export function BirdScreen() {
  const router = useRouter(), { services, userId, refresh } = useSession(), { me } = useNest(), [bird, setBird] = useState(me.bird);
  const action = useAction(() => checkBird(bird.name)), { busy, error, run } = action;
  const submit = () => run(async () => { const saved = await services.nest.saveBird(userId, bird); return saved.ok ? refresh() : saved; }, () => router.replace('/partner'));
  return (
    <FormScreen form={action} step={3} art={
      <Scene height={396} nestY={300} scale={1.5} sun={[70, 80]} label="Un pajarito recién nacido en su nido"><NestBird x={196} y={232} plume={plumes[bird.color]} alive /><BrokenShell x={196} y={232} /></Scene>
    }>
      <Title note="Escoge su color y ponle nombre.">¡Nació tu pajarito!</Title>
      <ColorPicker value={bird.color} onPick={(color) => setBird({ ...bird, color })} />
      <Field name="birdName" label="Nombre de mi pajarito" value={bird.name} onChangeText={(name) => setBird({ ...bird, name })} maxLength={24} autoComplete="off" />
      <View style={{ flex: 1 }} />
      <ErrorText>{error}</ErrorText>
      <Button label="Continuar" busy={busy} onPress={submit} />
    </FormScreen>
  );
}

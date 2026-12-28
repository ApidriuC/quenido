import { Redirect } from 'expo-router';
import { Bird } from '../art/Bird';
import { EGG_YELLOW, PeekingEgg } from '../art/Egg';
import { Scene } from '../art/Scene';
import { InviteCard } from '../components/InviteCard';
import { FormScreen } from '../components/layout';
import { TextButton, Title } from '../components/ui';
import { useNest, useSession } from '../session/SessionProvider';
import { color, plumes } from '../theme/theme';

export function PartnerScreen() {
  const { setFlow } = useSession(), { me, partner } = useNest();
  if (partner) return <Redirect href="/ready" />;
  return (
    <FormScreen step={4} art={
      <Scene height={300} nestY={232} scale={1} sun={[70, 80]} label="Tu pajarito junto a un huevito que está por nacer"><Bird x={136} y={236} plume={plumes[me.bird.color]} /><PeekingEgg x={256} y={240} flip look={EGG_YELLOW} /></Scene>
    }>
      <Title note="Comparte tu código o escribe el suyo.">Falta tu pareja</Title>
      <InviteCard back={color.white} />
      <TextButton label="Lo hago después" onPress={() => setFlow(null)} />
    </FormScreen>
  );
}

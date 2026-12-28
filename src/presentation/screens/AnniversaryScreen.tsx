import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { Svg } from 'react-native-svg';
import { Bird } from '../art/Bird';
import { Heart } from '../art/Scene';
import { AnniversaryField } from '../components/calendar';
import { Sheet } from '../components/layout';
import { Text } from '../components/ui';
import { useAnniversary } from '../session/useAnniversary';
import { useNest, useSession } from '../session/SessionProvider';
import { plumes } from '../theme/theme';

export function AnniversaryScreen() {
  const router = useRouter(), { date } = useSession(), { me, partner } = useNest(), { day, setDay, form, save } = useAnniversary();
  return (
    <Sheet title="Nuestro aniversario" form={form} save="Guardar" onSave={() => save(() => router.back())}>
      <View style={{ alignItems: 'center' }} aria-hidden>
        <Svg width={196} height={112} viewBox="66 150 260 148"><Bird x={136} y={236} plume={plumes[me.bird.color]} /><Bird x={256} y={238} flip plume={plumes[partner?.bird.color ?? 'gris']} /><Heart x={196} y={176} scale={1.7} /></Svg>
      </View>
      <Text style={{ textAlign: 'center' }}>¿Qué día empezó todo? Lo celebramos cada año.</Text>
      <AnniversaryField value={day} now={date} onChange={setDay} />
    </Sheet>
  );
}

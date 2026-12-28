import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LoadingScene } from '../components/LoadingBird';
import { Button, Card, Text, TextButton } from '../components/ui';
import { errorText } from '../copy/errors';
import { useSession } from '../session/SessionProvider';
import { useAction } from '../session/useAction';

export function GateScreen() {
  const { failure, refresh, services } = useSession(), { busy, run } = useAction(), { bottom } = useSafeAreaInsets();
  return (
    <LoadingScene stopped={!!failure && !busy}>
      {failure ? (
        <Card style={{ position: 'absolute', left: 16, right: 16, bottom: bottom + 24, gap: 12 }}>
          <Text weight="semibold" size={18} accessibilityRole="alert" style={{ textAlign: 'center' }}>{errorText(failure)}</Text>
          <Button label="Intentar otra vez" busy={busy} onPress={() => void run(refresh)} /><TextButton label="Cerrar sesión" onPress={() => void services.account.signOut()} />
        </Card>
      ) : null}
    </LoadingScene>
  );
}

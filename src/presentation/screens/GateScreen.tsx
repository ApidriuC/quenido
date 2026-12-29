import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LoadingScene } from '../components/LoadingBird';
import { Button, Card, Text, TextButton } from '../components/ui';
import { errorText } from '../copy/errors';
import { useSession } from '../session/SessionProvider';
import { useAction } from '../session/useAction';
import { useRetry } from '../session/useRetry';
import { OfflineScreen } from './OfflineScreen';

export function GateScreen() {
  const { failure, services } = useSession(), retry = useRetry(), { busy, run } = useAction(), { bottom } = useSafeAreaInsets(), again = () => void run(retry), leave = () => void services.account.signOut();
  if (failure?.code === 'offline') return <OfflineScreen busy={busy} onRetry={again} onLeave={leave} />;
  return (
    <LoadingScene stopped={!!failure && !busy}>
      {failure ? (
        <Card style={{ position: 'absolute', alignSelf: 'center', width: '92%', maxWidth: 440, bottom: bottom + 24, gap: 12 }}>
          <Text weight="semibold" size={18} accessibilityRole="alert" style={{ textAlign: 'center' }}>{errorText(failure)}</Text>
          <Button label="Intentar otra vez" busy={busy} onPress={again} /><TextButton label="Cerrar sesión" onPress={leave} />
        </Card>
      ) : null}
    </LoadingScene>
  );
}

import { usePathname } from 'expo-router';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useSession } from './SessionProvider';

const CALM = ['/welcome', '/home', '/money', '/dates', '/goals', '/notes'];

// Solo cambia de versión donde no hay nada a medio llenar.
export function useNewestVersion() {
  const { services: { versions } } = useSession(), calm = CALM.includes(usePathname());
  useEffect(() => versions.save(), [versions]);
  useEffect(() => {
    if (!calm) return;
    let live = true;
    const look = () => void versions.newer().then((version) => { if (live && version) versions.open(version); }).catch(() => undefined);
    look();
    const watcher = AppState.addEventListener('change', (state) => { if (state === 'active') look(); });
    return () => { live = false; watcher.remove(); };
  }, [versions, calm]);
}

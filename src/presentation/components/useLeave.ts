import { useEffect } from 'react';
import { BackHandler, Platform } from 'react-native';

export function useLeave(on: boolean, leave: () => void) {
  useEffect(() => {
    if (!on) return;
    if (Platform.OS !== 'web') {
      const watcher = BackHandler.addEventListener('hardwareBackPress', () => { leave(); return true; });
      return () => watcher.remove();
    }
    const press = ({ key }: KeyboardEvent) => { if (key === 'Escape') leave(); };
    document.addEventListener('keydown', press);
    return () => document.removeEventListener('keydown', press);
  }, [on, leave]);
}

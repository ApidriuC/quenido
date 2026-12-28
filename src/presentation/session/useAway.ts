import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

export function useAway(): boolean {
  const [away, setAway] = useState(false);
  useEffect(() => {
    const watcher = AppState.addEventListener('change', (state) => setAway(state !== 'active'));
    return () => watcher.remove();
  }, []);
  return away;
}

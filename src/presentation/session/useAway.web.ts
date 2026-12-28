import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';

export function useAway(): boolean {
  const [away, setAway] = useState(false);
  useEffect(() => {
    // Se pinta de una vez: el celular congela la página apenas se oculta.
    const change = () => flushSync(() => setAway(document.hidden));
    document.addEventListener('visibilitychange', change);
    return () => document.removeEventListener('visibilitychange', change);
  }, []);
  return away;
}

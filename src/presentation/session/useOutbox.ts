import { useMemo, useRef, useState } from 'react';
import { fail, type Result } from '../../domain/shared/result';
import { errorText } from '../copy/errors';
import { useSession } from './SessionProvider';

// Cada cambio se ve de una vez y viaja después, en orden. Lo guardado solo se vuelve a pedir cuando ya salió el último.
export function useOutbox<T>(none: T) {
  const { refresh } = useSession(), [changes, setChanges] = useState(none), [error, setError] = useState(''), queue = useRef<Promise<unknown>>(Promise.resolve()), last = useRef(0);
  const { send, settled } = useMemo(() => ({
    settled: () => queue.current,
    send(name: string, work: () => Promise<Result>) {
      const turn = ++last.current;
      setError('');
      queue.current = queue.current.then(async () => {
        const result = await work().catch(() => fail('unexpected'));
        if (!result.ok) setError(`No se guardó «${name}». ${errorText(result)}`);
        if (turn !== last.current) return;
        await refresh();
        if (turn === last.current) setChanges(none);
      });
    },
  }), [refresh, none]);
  return { changes, setChanges, error, send, settled };
}

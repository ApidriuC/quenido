import type { ConnectionGateway } from '../../application/ports';

const on = () => navigator.onLine;

function watch(listener: (on: boolean) => void) {
  const tell = () => listener(on());
  addEventListener('online', tell);
  addEventListener('offline', tell);
  return () => { removeEventListener('online', tell); removeEventListener('offline', tell); };
}

export const connection: ConnectionGateway = {
  on, watch,
  back: (ms) => new Promise((resolve) => {
    const finish = () => { clearTimeout(timer); stop(); resolve(); }, stop = watch(finish), timer = setTimeout(finish, ms);
  }),
  restart: () => location.reload(),
};

import type { ConnectionGateway } from '../../application/ports';

export const connection: ConnectionGateway = {
  on: () => true,
  back: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  watch: () => () => undefined,
  restart: () => undefined,
};

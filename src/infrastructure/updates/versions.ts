import type { VersionGateway } from '../../application/ports';

export const versions: VersionGateway = { current: () => '', save: () => undefined, newer: async () => null, open: () => undefined };

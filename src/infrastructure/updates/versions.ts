import type { VersionGateway } from '../../application/ports';

export const versions: VersionGateway = { newer: async () => null, open: () => undefined };

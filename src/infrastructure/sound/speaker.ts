import type { Speaker } from '../../application/ports';

export const speaker: Speaker = { can: false, listen: () => undefined, play: () => undefined };

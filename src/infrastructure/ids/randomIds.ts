import { randomUUID } from 'expo-crypto';
import type { IdMaker } from '../../application/ports';

export const randomIds: IdMaker = { next: () => randomUUID() };

import type { IsoDate } from '../calendar/dates';
import type { Issues } from '../shared/result';

export const PRIVACY_VERSION: IsoDate = '2026-12-28';
export const ADULT_AGE = 18;

export type Owner = { name: string; city: string; address: string; email: string; phone: string };

export const checkConsent = (accepted: boolean): Issues => ({ privacy: accepted ? null : 'privacy_required' });
export const needsConsent = (accepted: IsoDate | null) => !accepted || accepted < PRIVACY_VERSION;

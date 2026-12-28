export type Prove = (action: string) => Promise<string | undefined>;
export type Look = { title: string; note: string; cancel: string; ink: string; paper: string; tint: string; heading: string; body: string };

export const createHumanCheck = (_siteKey: string | null, _look: Look): Prove => async () => undefined;

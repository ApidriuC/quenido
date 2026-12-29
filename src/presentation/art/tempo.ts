export const part = (from: number, to: number, at: number) => Math.min(1, Math.max(0, (at - from) / (to - from)));
export const ease = (from: number, to: number, at: number) => { const p = part(from, to, at); return p * p * (3 - 2 * p); };
export const beat = (from: number, to: number, at: number) => Math.sin(Math.PI * part(from, to, at));

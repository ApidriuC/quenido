import { today, type IsoDate } from '../calendar/dates';
import type { Issues } from '../shared/result';

export const PAPERS = ['#ffe34d', '#ff9dbd', '#9fdcff', '#a9ead9', '#ffffff'] as const;
export const MAX_NOTE = 180;

export type NoteDraft = { body: string; paper: string };
export type Note = NoteDraft & { id: string; authorId: string | null; kept: boolean; keptBy: string | null; createdAt: string };

// Quita controles y marcas que voltean el texto, pero deja los saltos de línea y los emojis compuestos.
export const cleanNote = (text: string) => Array.from(text.replace(/(?!\n)\p{Cc}|[\u202a-\u202e\u2066-\u2069]/gu, '').replace(/\n{3,}/g, '\n\n').trim()).slice(0, MAX_NOTE).join('');
export const checkNote = ({ body }: NoteDraft): Issues => ({ body: cleanNote(body) ? null : 'note_required' });

export const writtenOn = ({ createdAt }: Note): IsoDate => today(new Date(createdAt));
const newest = (a: Note, b: Note) => Date.parse(b.createdAt) - Date.parse(a.createdAt);
export const notesOf = (notes: Note[], date: IsoDate) => notes.filter((note) => writtenOn(note) === date).sort(newest);
export const keptNotes = (notes: Note[]) => notes.filter((note) => note.kept).sort(newest);
export const latestFrom = (notes: Note[], authorId: string | undefined, date: IsoDate) => notesOf(notes, date).find((note) => note.authorId === authorId) ?? null;
export const unreadNotes = (notes: Note[], userId: string, date: IsoDate, seenAt: string) => notesOf(notes, date).filter(({ authorId, createdAt }) => authorId !== null && authorId !== userId && Date.parse(createdAt) > (Date.parse(seenAt) || 0));
export const canRelease = ({ kept, keptBy }: Note, userId: string) => !kept || keptBy === null || keptBy === userId;

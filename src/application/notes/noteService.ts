import { parts, today } from '../../domain/calendar/dates';
import { canRelease, checkNote, cleanNote, type Note, type NoteDraft } from '../../domain/notes/notes';
import { fail, verdict, type Result } from '../../domain/shared/result';
import type { Clock, IdMaker, KeyValueStore, NoteGateway } from '../ports';

const SEEN = 'quenido.notes-seen';

export function createNoteService({ notes, store, ids, clock }: { notes: NoteGateway; store: KeyValueStore; ids: IdMaker; clock: Clock }) {
  return {
    newId: () => ids.next(),
    load() {
      const { year, month, day } = parts(today(clock.now()));
      return notes.load(new Date(year, month - 1, day).toISOString());
    },
    async leave(id: string, draft: NoteDraft): Promise<Result> {
      const valid = verdict(checkNote(draft));
      return valid.ok ? notes.add(id, { ...draft, body: cleanNote(draft.body) }) : valid;
    },
    async keep(note: Note, userId: string): Promise<Result> {
      return canRelease(note, userId) ? notes.keep(note.id, !note.kept) : fail('note_kept');
    },
    async seen(userId: string): Promise<string> {
      try {
        const mark = JSON.parse((await store.read(SEEN)) ?? 'null') as { userId: string; at: string } | null;
        return mark?.userId === userId && typeof mark.at === 'string' ? mark.at : '';
      } catch { return ''; }
    },
    look: (userId: string, { createdAt }: Note) => store.write(SEEN, JSON.stringify({ userId, at: createdAt })).catch(() => undefined),
    forget: () => store.remove(SEEN).catch(() => undefined),
  };
}

export type NoteService = ReturnType<typeof createNoteService>;

import { parts, today } from '../../domain/calendar/dates';
import { canRelease, checkNote, cleanNote, type Note, type NoteDraft } from '../../domain/notes/notes';
import { fail, verdict, type Result } from '../../domain/shared/result';
import type { Clock, IdMaker, NoteGateway } from '../ports';

export function createNoteService({ notes, ids, clock }: { notes: NoteGateway; ids: IdMaker; clock: Clock }) {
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
  };
}

export type NoteService = ReturnType<typeof createNoteService>;

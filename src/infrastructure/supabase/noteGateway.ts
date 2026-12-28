import type { NoteGateway } from '../../application/ports';
import type { Note } from '../../domain/notes/notes';
import { fail, ok } from '../../domain/shared/result';
import type { Supabase } from './client';
import { addOnce, changeOne, everyRow } from './request';

type NoteRow = { id: string; author_id: string | null; body: string; paper: string; kept: boolean; kept_by: string | null; created_at: string };

const toNote = (row: NoteRow): Note => ({ id: row.id, authorId: row.author_id, body: row.body, paper: row.paper, kept: row.kept, keptBy: row.kept_by, createdAt: row.created_at });

export function createNoteGateway(db: Supabase): NoteGateway {
  return {
    async load(since) {
      const found = await everyRow<NoteRow>((from, to) => db.from('notes').select('id, author_id, body, paper, kept, kept_by, created_at')
        .or(`kept.eq.true,created_at.gte."${since}"`).order('created_at', { ascending: false }).order('id').range(from, to).overrideTypes<NoteRow[], { merge: false }>());
      return found.ok ? ok(found.value.map(toNote)) : found;
    },
    add: (id, { body, paper }) => addOnce(db.from('notes').insert({ id, body, paper }), () => changeOne(db.from('notes').select('id').eq('id', id))),
    async keep(id, kept) {
      const saved = await changeOne(db.from('notes').update({ kept }).eq('id', id).select('id'));
      return !saved.ok && saved.code === 'not_yours' ? fail('note_kept') : saved;
    },
  };
}

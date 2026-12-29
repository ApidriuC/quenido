import { describe, expect, it } from 'vitest';
import { createNoteService } from '../src/application/notes/noteService';
import { unreadNotes, type Note } from '../src/domain/notes/notes';
import { done, ok } from '../src/domain/shared/result';
import { glances, sectionLabel, type Glance } from '../src/presentation/copy/sections';

const note = (id: string, authorId: string | null, hour: number, day = 28): Note => ({ id, authorId, body: id, paper: '#ffffff', kept: false, keptBy: null, createdAt: new Date(2026, 11, day, hour).toISOString() });
const NOTES = [note('ayer', 'ella', 9, 27), note('temprano', 'ella', 7), note('mia', 'yo', 8), note('sin dueño', null, 9), note('tarde', 'ella', 10)];

describe('noticas sin leer', () => {
  it('cuenta solo las de hoy, de la pareja y posteriores a la última vista', () => {
    const unread = (seenAt: string) => unreadNotes(NOTES, 'yo', '2026-12-28', seenAt).map(({ id }) => id);
    expect(unread('')).toEqual(['tarde', 'temprano']);
    expect(unread(NOTES[1]!.createdAt)).toEqual(['tarde']);
    expect(unread(NOTES[4]!.createdAt)).toEqual([]);
    expect(unread('dañado')).toEqual(['tarde', 'temprano']);
  });

  it('recuerda hasta dónde se leyó, por persona, y lo borra al salir', async () => {
    const saved = new Map<string, string>(), store = { read: async (key: string) => saved.get(key) ?? null, write: async (key: string, value: string) => void saved.set(key, value), remove: async (key: string) => void saved.delete(key) };
    const notes = createNoteService({ notes: { load: async () => ok([]), add: async () => done, keep: async () => done }, store, ids: { next: () => '1' }, clock: { now: () => new Date() } });
    expect(await notes.seen('yo')).toBe('');
    await notes.look('yo', NOTES[4]!);
    expect(await notes.seen('yo')).toBe(NOTES[4]!.createdAt);
    expect(await notes.seen('otra persona')).toBe('');
    expect([...saved.values()].join()).not.toContain('tarde');
    saved.set([...saved.keys()][0]!, '{roto');
    expect(await notes.seen('yo')).toBe('');
    await notes.forget();
    expect(saved.size).toBe(0);
  });
});

describe('daticos del menú', () => {
  const EMPTY: Glance = { bill: null, things: 0, missing: 0, chores: 0, turns: 0, plan: null, eggs: 0, unread: 0, today: 0, streak: null, decor: 0 }, look = (some: Partial<Glance>) => glances({ ...EMPTY, ...some });

  it('dice algo claro cuando todavía no hay nada', () => {
    expect(look({})).toMatchObject({ money: 'Todo al día', market: 'Lista vacía', chores: 'Sin oficios', dates: 'Sin planes', goals: 'Sin huevitos', notes: 'Ninguna hoy', nest: 'Sin adornos' });
  });

  it('cuenta lo pendiente en singular y en plural', () => {
    expect(look({ bill: 1, things: 7, missing: 1, chores: 3, turns: 1, plan: 0, eggs: 1, unread: 1, today: 4 })).toMatchObject({ money: 'Pago mañana', market: 'Falta 1', chores: 'Te toca 1', dates: 'Plan hoy', goals: '1 huevito', notes: '1 nueva' });
    expect(look({ bill: 12, things: 7, missing: 5, chores: 3, turns: 2, plan: 3, eggs: 4, unread: 2, today: 4 })).toMatchObject({ money: 'Pago en 12 días', market: 'Faltan 5', chores: 'Te tocan 2', dates: 'Plan en 3 días', goals: '4 huevitos', notes: '2 nuevas' });
    expect(look({ bill: -2, things: 7, chores: 3, today: 3 })).toMatchObject({ money: 'Pago vencido', market: 'Todo listo', chores: 'Al día', notes: '3 de hoy' });
  });

  it('del nido cuenta la racha, y sin pareja los adornos', () => {
    expect([look({ streak: 14, decor: 3 }).nest, look({ streak: 0, decor: 3 }).nest, look({ decor: 1 }).nest, look({ decor: 3 }).nest]).toEqual(['Racha de 14', 'Sin racha', '1 adorno', '3 adornos']);
  });

  it('lee el numerito completo a quien usa lector de pantalla', () => {
    expect([sectionLabel('market', 0), sectionLabel('market', 1), sectionLabel('notes', 2), sectionLabel('chores', 2)]).toEqual(['Mercado', 'Mercado, falta 1', 'Noticas, 2 nuevas', 'Oficios, te tocan 2']);
  });
});

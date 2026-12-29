import { describe, expect, it, vi } from 'vitest';
import { createChoreService } from '../../src/application/chores/choreService';
import type { ChoreGateway } from '../../src/application/ports';
import type { Chore, Couple } from '../../src/domain/chores/chores';
import { done, ok } from '../../src/domain/shared/result';

const me = { userId: 'ana', seat: 1 as const, income: 0, birthday: null, bird: { name: 'Ana', color: 'azul' as const } }, nest: Couple = { me, partner: { ...me, userId: 'beto', seat: 2 } };
const cook: Chore = { id: 'c', name: 'Cocinar', icon: 'olla', days: [0, 1, 2, 3, 4, 5, 6], rotates: true, who: 'ana', startsOn: '2026-12-28', startsAt: null, lentOn: null, doneOn: null, doneBy: null, thanked: false };

function setup() {
  const chores = { load: vi.fn(async () => ok([])), add: vi.fn(async () => done), edit: vi.fn(async () => done), mark: vi.fn(async () => done), pass: vi.fn(async () => done), thank: vi.fn(async () => done), remove: vi.fn(async () => done) } satisfies ChoreGateway;
  return { chores, service: createChoreService({ chores, ids: { next: () => 'nuevo' }, clock: { now: () => new Date(2026, 11, 29, 9) } }) };
}
const { days, icon, rotates, who, startsAt } = cook, draft = { name: ' barrer ', days, icon, rotates, who, startsAt };

describe('servicio de oficios', () => {
  it('guarda limpio lo nuevo y corrige lo que ya estaba', async () => {
    const { service, chores } = setup();
    expect(await service.save('c', draft, null, nest)).toEqual(done);
    expect(chores.add).toHaveBeenCalledWith('c', { ...draft, name: 'Barrer', startsOn: '2026-12-29' });
    await service.save('c', { ...draft, who: 'beto' }, cook, nest);
    expect(chores.edit).toHaveBeenCalledWith('c', { ...draft, name: 'Barrer', startsOn: '2026-12-28' });
  });

  it('no manda nada si algo quedó mal', async () => {
    const { service, chores } = setup();
    expect(await service.save('c', { ...draft, name: '', days: [] }, null, nest)).toMatchObject({ ok: false, fields: { name: 'chore_required', days: 'days_required' } });
    expect(chores.add).not.toHaveBeenCalled();
  });

  it('marca con la fecha de hoy y pasa el turno desde hoy', async () => {
    const { service, chores } = setup();
    await service.mark('c', true); await service.mark('c', false); await service.pass(cook, nest);
    expect(chores.mark.mock.calls).toEqual([['c', '2026-12-29'], ['c', null]]);
    expect(chores.pass).toHaveBeenCalledWith('c', { who: 'ana', startsOn: '2026-12-29' });
  });
});

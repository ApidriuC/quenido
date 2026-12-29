import { describe, expect, it } from 'vitest';
import { byAisle, checkThing, checkWant, guessAisle, marketSpending, missingThings, readThing, usualThings, type Thing } from '../../src/domain/market/market';
import type { Movement } from '../../src/domain/money/ledger';
import type { Nest } from '../../src/domain/nest/nest';
import { boughtText, leftText } from '../../src/presentation/copy/market';
import { movementNote } from '../../src/presentation/copy/money';

const thing = (name: string, over: Partial<Thing> = {}): Thing => ({ id: name, name, quantity: '', aisle: 'other', addedBy: 'ana', got: false, ...over });
const buy = (amount: number, movedOn: string, over: Partial<Movement> = {}): Movement => ({ id: `${movedOn}-${amount}`, ownerId: 'ana', name: 'Mercado', icon: 'mercado', amount, flow: 'out', source: 'shared', movedOn, billId: null, dueOn: null, goalId: null, household: true, toGoal: false, things: 3, ...over });

describe('la lista del mercado', () => {
  it('separa la cantidad de lo que se escribe', () => {
    const read = (text: string) => { const { name, quantity } = readThing(text); return [name, quantity]; };
    expect(['leche, 2', 'arroz x 2 kilos', 'Huevos 30', 'papel higiénico x12', 'pan', '7up', '2 aguacates', '  café  '].map(read)).toEqual([['Leche', '2'], ['Arroz', '2 kilos'], ['Huevos', '30'], ['Papel higiénico', '12'], ['Pan', ''], ['7up', ''], ['2 aguacates', ''], ['Café', '']]);
    expect(readThing(`arroz ${'9'.repeat(80)}`).quantity.length).toBeLessThanOrEqual(20);
  });

  it('adivina el pasillo, con o sin tildes', () => {
    expect(['Jabón', 'jabon', 'Plátanos', 'Papas', 'Papel higiénico', 'Leche', 'Jamón', 'Café', 'Pan', 'Pancake', 'Pilas'].map(guessAisle)).toEqual(['cleaning', 'cleaning', 'fresh', 'fresh', 'cleaning', 'dairy', 'meat', 'pantry', 'pantry', 'other', 'other']);
  });

  it('marca lo vacío, lo repetido y lo que no son letras ni números', () => {
    const things = [thing('Café')], good = { name: 'Té', quantity: '', aisle: 'pantry' } as const;
    expect(['', '   ', 'cafe, 2', '???', 'té'].map((text) => checkWant(text, things).want)).toEqual(['thing_required', 'thing_required', 'thing_listed', 'label_invalid', null]);
    expect(checkThing(good, things)).toEqual({ name: null, quantity: null });
    expect(checkThing({ ...good, name: 'CAFÉ', quantity: '--' }, things)).toEqual({ name: 'thing_listed', quantity: 'quantity_invalid' });
  });

  it('agrupa por pasillo y solo propone lo que no está', () => {
    const things = [thing('Jabón', { aisle: 'cleaning' }), thing('Leche deslactosada', { aisle: 'dairy', got: true }), thing('Queso', { aisle: 'dairy' })];
    expect(byAisle(things).map((group) => [group.aisle, group.things.length])).toEqual([['dairy', 2], ['cleaning', 1]]);
    expect(missingThings(things)).toHaveLength(2);
    expect(usualThings(things).slice(0, 4)).toEqual(['Huevos', 'Pan', 'Arroz', 'Café']);
  });

  it('suma solo los mercados de cada mes', () => {
    const movements = [buy(100, '2026-12-02'), buy(50, '2026-12-20', { source: 'own', ownerId: 'beto' }), buy(70, '2026-11-30'), buy(9, '2026-12-03', { icon: 'cena' }), buy(9, '2026-12-03', { flow: 'in' }), buy(9, '2026-12-03', { toGoal: true })];
    expect(marketSpending(movements, 120, '2026-12-28')).toMatchObject({ spent: 150, before: 70, lastMonth: '2026-11-01', left: -30, part: 1, purchases: [{ amount: 50 }, { amount: 100 }, { amount: 70 }] });
    expect(marketSpending([], 0, '2027-01-05')).toMatchObject({ spent: 0, before: 0, lastMonth: '2026-12-01', left: null, part: 0 });
  });

  it('lo cuenta en palabras', () => {
    expect([leftText(0, 0), leftText(0, 3), leftText(1, 3), leftText(5, 7), leftText(1, 1)]).toEqual(['No falta nada en la casa', '¡Ya está todo!', 'Falta 1 de 3 cosas', 'Faltan 5 de 7 cosas', 'Falta 1 de 1 cosa']);
    expect([boughtText(['Bananos', 'Leche'], 5), boughtText([], 1), boughtText(['Pan'], 0), boughtText(['A', 'B', 'C', 'D', 'E', 'F', 'G'], 0)]).toEqual(['Bananos y leche. Siguen 5 cosas en la lista.', 'Sigue 1 cosa en la lista.', 'Pan. La lista queda vacía.', 'A, b, c, d, e y 2 cosas más. La lista queda vacía.']);
  });

  it('dice quién pagó la compra, salvo cuando es mía y de lo mío', () => {
    const nest = { me: { userId: 'ana', bird: { name: 'Copito' } }, partner: { userId: 'beto', bird: { name: 'Trueno' } } } as Nest, own = { source: 'own' } as const;
    expect([buy(1, '2026-12-02'), buy(1, '2026-12-02', own), buy(1, '2026-12-02', { ...own, ownerId: 'beto', things: 1 }), buy(1, '2026-12-02', { things: 0 })].map((movement) => movementNote(movement, nest))).toEqual(['3 cosas, Copito', '3 cosas', '1 cosa, Trueno', 'Copito']);
  });
});

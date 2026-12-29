import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { splitMonth, type MonthPlan, type SplitMode } from '../../src/domain/money/split';
import { openDatabase, type Database, type Who } from './database';

let base: Database, ana: Who, beto: Who, spy: Who;
type Totals = { shared: number; saving: number; own: number; put: Record<string, number> };

const thisMonth = async () => (await base.db.query<{ m: string }>(`select to_char(now() at time zone 'America/Bogota', 'YYYY-MM-01') as m`)).rows[0]!.m;
const shift = (month: string, by: number) => { const [y = 0, m = 1] = month.split('-').map(Number), index = y * 12 + m - 1 + by; return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}-01`; };
const day = (month: string) => `${month.slice(0, 8)}15`;
const totals = async (who: Who, month: string) => (await base.as<Totals>(who, 'select * from month_totals($1)', [month], { method: 'GET' })).rows[0]!;
const invite = async (who: Who) => (await base.as<{ code: string }>(who, 'select * from create_invite()', [], { method: 'POST' })).rows[0]!.code;
const pair = async () => { await base.as(beto, 'select join_nest($1)', [await invite(ana)]); };
const move = (who: Who, month: string, amount: number, over: { flow?: string; source?: string; goal?: string } = {}) =>
  base.as<{ id: string }>(who, `insert into movements (name, icon, amount, flow, source, moved_on, goal_id) values ('x', 'cafe', $1, $2, $3, $4, $5) returning id`, [amount, over.flow ?? 'out', over.source ?? 'shared', day(month), over.goal ?? null]).then(({ rows }) => rows[0]!.id);
const goal = (who: Who, target = 1_000_000) => base.as<{ id: string }>(who, `insert into goals (name, target, color) values ('Playa', $1, '#ffd63d') returning id`, [target]).then(({ rows }) => rows[0]!.id);
const saved = async (id: string) => (await base.db.query<{ saved: number }>('select saved from public.goals where id = $1', [id])).rows[0]?.saved;
// Finge que el reparto de hoy viene de hace varios meses.
const since = (months: number) => base.db.query(`update private.budgets set month = (month - make_interval(months => $1))::date`, [months]);

beforeAll(async () => { base = await openDatabase(); });
beforeEach(async () => {
  await base.db.exec('delete from auth.users; delete from public.nests');
  ana = await base.signUp('Ana'); beto = await base.signUp('Beto'); spy = await base.signUp('Espia');
});

describe('lo que sobra pasa al otro mes', () => {
  const plan = async () => { await base.as(ana, `update members set income = 6000000`); await base.as(ana, `update nests set home_amount = 3000000, saving_amount = 1000000`); };

  it('sobre o falte, en el fondo y en lo de cada quien', async () => {
    const now = await thisMonth();
    await plan(); await since(2);
    expect(await totals(ana, now)).toEqual({ shared: 6_000_000, saving: 2_000_000, own: 4_000_000, put: {} });
    await move(ana, shift(now, -2), 3_500_000); await move(ana, shift(now, -1), 2_800_000); await move(ana, shift(now, -1), 100_000, { flow: 'in' });
    await move(ana, shift(now, -1), 4_100_000, { source: 'own' }); await move(ana, now, 900_000);
    expect(await totals(ana, now)).toMatchObject({ shared: -200_000, own: -100_000 });
    expect(await totals(ana, shift(now, -1))).toMatchObject({ shared: -500_000, own: 2_000_000 });
  });

  it('cambiar el reparto hoy no reescribe los meses que ya cerraron', async () => {
    const now = await thisMonth();
    await plan(); await since(1);
    await base.as(ana, `update nests set home_amount = 1, saving_amount = 0`); await base.as(ana, `update members set income = 1`);
    expect(await totals(ana, now)).toMatchObject({ shared: 3_000_000, saving: 1_000_000, own: 2_000_000 });
  });

  it('no arrastra deudas de cuando todavía no habían armado el fondo', async () => {
    const now = await thisMonth();
    await since(3);
    await move(ana, shift(now, -2), 700_000); await move(ana, shift(now, -5), 700_000, { flow: 'in' });
    expect(await totals(ana, now)).toMatchObject({ shared: 0, own: 0 });
    await move(ana, shift(now, -1), 50_000, { flow: 'in' });
    expect(await totals(ana, now)).toMatchObject({ shared: 50_000, own: 0 });
  });

  it('los aportes gastan primero lo de ahorrar, y lo que se tomó del hogar no se devuelve solo', async () => {
    const now = await thisMonth(), egg = await goal(ana, 90_000_000);
    await plan(); await since(2);
    await move(ana, shift(now, -2), 1_400_000, { goal: egg });
    expect(await totals(ana, shift(now, -1))).toMatchObject({ shared: 2_600_000, saving: 0 });
    expect(await totals(ana, now)).toMatchObject({ shared: 5_600_000, saving: 1_000_000 });
  });

  it('coincide con ir sumando mes a mes, en muchos casos al azar', async () => {
    const now = await thisMonth(), egg = await goal(ana, 999_999_999), nest = (await base.db.query<{ nest_id: string }>('select nest_id from public.members where user_id = $1', [ana!.id])).rows[0]!.nest_id;
    let seed = 7;
    const random = (top: number) => { seed = (seed * 48271) % 2147483647; return seed % top; };
    for (let round = 0; round < 12; round++) {
      await base.db.query('delete from public.movements'); await base.db.query('delete from private.budgets where nest_id = $1', [nest]);
      let home = 0, pocket = 0, amount = 0, saving = 0;
      for (let back = 5; back > 0; back--) {
        const month = shift(now, -back);
        if (back === 5 || random(2)) {
          amount = 1 + random(900); saving = random(500);
          await base.db.query('insert into private.budgets (nest_id, month, amount, saving) values ($1, $2, $3, $4)', [nest, month, amount, saving]);
        }
        const spent = 1 + random(1200), eggs = 1 + random(700);
        await base.db.query(`insert into public.movements (nest_id, owner_id, name, icon, amount, moved_on, goal_id) values ($1, $2, 'x', 'cafe', $3, $5, null), ($1, $2, 'x', 'cafe', $4, $5, $6)`, [nest, ana!.id, spent, eggs, day(month), egg]);
        const level = pocket + saving - eggs;
        home += amount - spent + Math.min(0, level); pocket = Math.max(0, level);
      }
      expect(await totals(ana, now)).toMatchObject({ shared: home, saving: pocket });
    }
  });

  it('la base de datos reparte igual que la app', async () => {
    await pair();
    let seed = 11;
    const random = (top: number) => { seed = (seed * 48271) % 2147483647; return seed % top; };
    for (let round = 0; round < 40; round++) {
      const incomes = { 1: random(4) ? random(9_999_999) : 0, 2: random(4) ? random(9_999_999) : 0 };
      const next: MonthPlan = { homeAmount: random(3) ? random(6_000_000) : 0, savingAmount: random(3) ? random(2_000_000) : 0, splitMode: (['half', 'proportional', 'custom'] as SplitMode[])[random(3)]!, splitPercent: random(101) };
      await base.db.query('update public.members set income = case seat when 1 then $1::bigint else $2::bigint end', [incomes[1], incomes[2]]);
      await base.db.query('update public.nests set home_amount = $1, saving_amount = $2, split_mode = $3, split_percent = $4', [next.homeAmount, next.savingAmount, next.splitMode, next.splitPercent]);
      const { rows } = await base.db.query<{ seat: 1 | 2; amount: number }>('select m.seat, b.amount from private.budgets b join public.members m using (user_id) where m.user_id in ($1, $2) order by m.seat', [ana!.id, beto!.id]);
      expect(rows.map((row) => row.amount), JSON.stringify({ incomes, next })).toEqual([splitMonth(next, incomes).share[1], splitMonth(next, incomes).share[2]]);
    }
  });

  it('al enlazarse se juntan los fondos y al separarse cada quien se queda con lo suyo', async () => {
    const now = await thisMonth();
    await plan();
    await base.as(beto, 'update members set income = 900000'); await base.as(beto, 'update nests set home_amount = 400000');
    await since(1);
    await move(beto, shift(now, -1), 150_000); await move(beto, shift(now, -1), 20_000, { source: 'own' });
    await pair();
    expect(await totals(ana, now)).toMatchObject({ shared: 3_250_000, saving: 1_000_000, own: 2_000_000 });
    expect(await totals(beto, now)).toMatchObject({ shared: 3_250_000, saving: 1_000_000, own: 480_000 });
    await base.as(beto, 'select leave_nest()');
    expect(await totals(ana, now)).toMatchObject({ shared: 3_250_000, own: 2_000_000 });
    expect(await totals(beto, now)).toMatchObject({ shared: 0, saving: 0, own: 480_000 });
  });

  it('sin fondo a cada quien le pasa solo lo suyo', async () => {
    const now = await thisMonth();
    await pair();
    await base.as(ana, 'update members set income = 3000000'); await base.as(beto, 'update members set income = 1000000');
    await since(1);
    await move(ana, shift(now, -1), 400_000, { source: 'own' });
    expect(await totals(ana, now)).toMatchObject({ shared: 0, saving: 0, own: 2_600_000 });
    expect(await totals(beto, now)).toMatchObject({ shared: 0, saving: 0, own: 1_000_000 });
  });

  it('nadie ve cuánto le quedó a la pareja ni lo de otro nido', async () => {
    const now = await thisMonth();
    await plan(); await pair(); await since(1);
    await move(ana, shift(now, -1), 1_234_567, { source: 'own' });
    expect(JSON.stringify(await totals(beto, now))).not.toContain(String(2_000_000 - 1_234_567));
    expect(await totals(spy, now)).toEqual({ shared: 0, saving: 0, own: 0, put: {} });
    await expect(base.as(null, 'select * from month_totals($1)', [now], { method: 'GET' })).rejects.toThrow(/login_needed/);
    for (const month of ['0001-01-01', '9999-12-01']) expect(await totals(spy, month)).toMatchObject({ shared: 0 });
    await expect(totals(spy, '5000000-01-01')).rejects.toThrow(/out of range/);
  });
});

describe('la plata de los huevitos', () => {
  it('entra, se corrige y sale junto con su movimiento', async () => {
    const now = await thisMonth(), egg = await goal(ana), id = await move(ana, now, 300_000, { goal: egg });
    expect(await saved(egg)).toBe(300_000);
    await base.as(ana, 'update movements set amount = 450000 where id = $1', [id]);
    expect(await saved(egg)).toBe(450_000);
    await expect(base.as(ana, 'update movements set amount = 1000001 where id = $1', [id])).rejects.toThrow(/goal_full/);
    await expect(move(ana, now, 550_001, { goal: egg })).rejects.toThrow(/goal_full/);
    await base.as(ana, 'delete from movements where id = $1', [id]);
    expect(await saved(egg)).toBe(0);
  });

  it('un aporte individual solo lo ve y lo toca quien lo hizo, aunque el huevito sea de los dos', async () => {
    await pair();
    const now = await thisMonth(), egg = await goal(ana);
    await move(beto, now, 200_000, { goal: egg, source: 'own' });
    expect((await base.as(ana, 'select * from movements')).rows).toEqual([]);
    await base.as(ana, 'delete from movements'); await base.as(ana, 'update movements set amount = 1');
    expect(await saved(egg)).toBe(200_000);
    expect((await totals(ana, now)).put).toEqual({ [egg]: 200_000 });
  });

  it('no se puede hacer pasar por ingreso, por pago ni por gasto del hogar', async () => {
    const now = await thisMonth(), egg = await goal(ana), id = await move(ana, now, 1, { goal: egg });
    await expect(move(ana, now, 1, { goal: egg, flow: 'in' })).rejects.toThrow(/check constraint/);
    await expect(base.as(ana, `update movements set flow = 'in' where id = $1`, [id])).rejects.toThrow(/check constraint/);
    for (const column of ['goal_id = null', 'to_goal = false']) await expect(base.as(ana, `update movements set ${column} where id = $1`, [id])).rejects.toThrow(/permission denied/);
    await expect(base.as(ana, `insert into movements (name, icon, amount, moved_on, to_goal) values ('x', 'cafe', 1, '2026-12-28', true)`)).rejects.toThrow(/permission denied/);
  });

  it('quitar el huevito no devuelve plata ni la confunde con un gasto del hogar', async () => {
    const now = await thisMonth(), egg = await goal(ana);
    await move(ana, now, 300_000, { goal: egg });
    await base.as(ana, 'delete from goals where id = $1', [egg]);
    expect((await base.as(ana, 'select goal_id, to_goal, amount from movements')).rows).toEqual([{ goal_id: null, to_goal: true, amount: 300_000 }]);
  });

  it('lo aportado se queda en el huevito cuando alguien se enlaza, se va o borra su cuenta', async () => {
    const now = await thisMonth(), his = await goal(beto);
    await move(beto, now, 100_000, { goal: his });
    await pair();
    expect(await saved(his)).toBe(100_000);
    await move(beto, now, 200_000, { goal: his, source: 'own' });
    await base.as(beto, 'select leave_nest()');
    expect(await saved(his)).toBe(300_000);
    expect((await base.as(beto, 'select source, goal_id, to_goal from movements')).rows).toEqual([{ source: 'own', goal_id: null, to_goal: true }]);
    await pair();
    await move(beto, now, 50_000, { goal: his, source: 'own' });
    await base.as(beto, 'select delete_account()');
    expect(await saved(his)).toBe(350_000);
  });
});

describe('el aniversario', () => {
  const mark = (who: Who, date: string) => base.as(who, `insert into events (title, icon, kind, repeats, starts_on, anniversary) values ('Aniversario', 'corazon', 'special', 'year', $1, true)`, [date]);
  const dates = async (who: Who) => (await base.as<{ on: string }>(who, `select starts_on::text as on from events where anniversary`)).rows.map((row) => row.on);

  it('es uno solo por nido y ninguno de otro nido lo ve', async () => {
    await pair();
    await mark(ana, '2024-02-14');
    await expect(mark(beto, '2024-02-15')).rejects.toThrow(/one_anniversary/);
    expect([await dates(beto), await dates(spy)]).toEqual([['2024-02-14'], []]);
  });

  it('se va con la separación, y una fecha previa no impide enlazarse', async () => {
    await pair(); await mark(ana, '2024-02-14');
    await base.as(beto, 'select leave_nest()');
    expect(await dates(ana)).toEqual([]);
    await mark(ana, '2020-01-01'); await mark(beto, '2021-01-01');
    await pair();
    expect([await dates(ana), (await base.as(ana, 'select id from events')).rows.length]).toEqual([['2020-01-01'], 2]);
  });
});

import type { MarketGateway } from '../../application/ports';
import { isAisle, type Thing } from '../../domain/market/market';
import { fail, ok } from '../../domain/shared/result';
import type { Supabase } from './client';
import { addOnce, changeOne, everyRow, quiet, settle } from './request';

type ThingRow = { id: string; added_by: string | null; name: string; quantity: string; aisle: string; got: boolean };

const toThing = ({ id, added_by, name, quantity, aisle, got }: ThingRow): Thing => ({ id, addedBy: added_by, name, quantity, aisle: isAisle(aisle) ? aisle : 'other', got });

export function createMarketGateway(db: Supabase): MarketGateway {
  const change = (id: string, changes: object) => changeOne(db.from('market_items').update(changes).eq('id', id).select('id'));
  return {
    async load() {
      const [things, nest] = await Promise.all([
        everyRow<ThingRow>((from, to) => db.from('market_items').select('id, added_by, name, quantity, aisle, got').order('created_at').order('id').range(from, to).overrideTypes<ThingRow[], { merge: false }>()),
        settle(db.from('nests').select('market_budget').single().overrideTypes<{ market_budget: number }, { merge: false }>()),
      ]);
      if (!things.ok) return things;
      if (!nest.ok) return nest;
      return nest.value ? ok({ things: things.value.map(toThing), budget: nest.value.market_budget }) : fail('unexpected');
    },
    add: (id, draft) => addOnce(db.from('market_items').insert({ id, ...draft }), () => change(id, draft)),
    edit: change,
    mark: (id, got) => change(id, { got }),
    remove: (id) => quiet(db.from('market_items').delete().eq('id', id)),
    buy: (id, { amount, source, movedOn }, things) => quiet(db.rpc('finish_shopping', { p_id: id, p_amount: amount, p_source: source, p_moved_on: movedOn, p_items: things })),
    saveBudget: (nestId, budget) => changeOne(db.from('nests').update({ market_budget: budget }).eq('id', nestId).select('id')),
  };
}

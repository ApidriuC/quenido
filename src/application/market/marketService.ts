import { today } from '../../domain/calendar/dates';
import { checkThing, checkWant, cleanThing, purchaseDraft, readThing, type Purchase, type Thing, type ThingDraft } from '../../domain/market/market';
import { checkMovement } from '../../domain/money/forms';
import { clampMoney } from '../../domain/money/money';
import { verdict, type Result } from '../../domain/shared/result';
import type { Clock, IdMaker, MarketGateway } from '../ports';

type Dependencies = { market: MarketGateway; ids: IdMaker; clock: Clock };

export function createMarketService({ market, ids, clock }: Dependencies) {
  return {
    newId: () => ids.next(),
    load: () => market.load(),
    async add(id: string, text: string, things: Thing[]): Promise<Result> {
      const valid = verdict(checkWant(text, things));
      return valid.ok ? market.add(id, readThing(text)) : valid;
    },
    async edit(id: string, draft: ThingDraft, others: Thing[]): Promise<Result> {
      const valid = verdict(checkThing(draft, others));
      return valid.ok ? market.edit(id, cleanThing(draft)) : valid;
    },
    mark: (id: string, got: boolean) => market.mark(id, got),
    remove: (id: string) => market.remove(id),
    async buy(id: string, purchase: Purchase, things: string[]): Promise<Result> {
      const valid = verdict(checkMovement(purchaseDraft(purchase), today(clock.now())));
      return valid.ok ? market.buy(id, purchase, things) : valid;
    },
    saveBudget: (nestId: string, budget: number) => market.saveBudget(nestId, clampMoney(budget)),
  };
}

export type MarketService = ReturnType<typeof createMarketService>;

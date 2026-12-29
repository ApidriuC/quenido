import { missingThings } from '../../domain/market/market';
import { useChores } from './ChoresProvider';
import { useMarket } from './MarketProvider';
import { useUnread } from './UnreadProvider';

// Los numeritos que lleva cada sección en el menú.
export function useCounts(): Record<string, number> {
  const { things } = useMarket(), { turns } = useChores(), { count } = useUnread();
  return { market: missingThings(things).length, chores: turns, notes: count };
}

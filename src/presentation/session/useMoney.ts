import { useMemo } from 'react';
import { overview } from '../../domain/money/overview';
import { useHome, useSession } from './SessionProvider';
import { useSaving } from './useSaving';

export function useMoney() {
  const { services, date } = useSession(), { nest, ledger } = useHome(), saveAndLook = useSaving();
  const view = useMemo(() => overview(nest, ledger, date), [nest, ledger, date]);
  return { money: services.money, nest, ledger, date, view, saveAndLook };
}

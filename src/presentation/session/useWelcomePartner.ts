import { useIsFocused } from 'expo-router';
import { useEffect, useState } from 'react';
import { useNest, useSession } from './SessionProvider';

// Celebra apenas llega la pareja, pero solo desde pantallas donde no se pierde nada a medio escribir.
export function useWelcomePartner() {
  const { setFlow, email } = useSession(), { partner } = useNest(), focused = useIsFocused(), [alone, setAlone] = useState(!partner);
  if (!partner && !alone) setAlone(true);
  useEffect(() => { if (alone && partner && focused) setFlow({ purpose: 'linked', email }); }, [alone, partner, focused, setFlow, email]);
}

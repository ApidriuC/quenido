import { useState } from 'react';
import { useSession } from '../session/SessionProvider';
import { SwitchRow } from './SwitchRow';
import { Card } from './ui';

export function SoundCard() {
  const { services: { sounds } } = useSession(), [on, setOn] = useState(sounds.on);
  if (!sounds.can) return null;
  const change = (wanted: boolean) => { setOn(wanted); void sounds.change(wanted); sounds.play('coin'); };
  return <Card><SwitchRow strong label="Sonidos" note="Moneditas, besitos y más. Solo cambia en este dispositivo." on={on} onChange={change} /></Card>;
}

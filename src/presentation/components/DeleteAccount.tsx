import { useState } from 'react';
import { useSession } from '../session/SessionProvider';
import { useAction } from '../session/useAction';
import { Confirm } from './Confirm';
import { Card, TextButton } from './ui';

export function DeleteAccount() {
  const { services, userId } = useSession(), [asking, setAsking] = useState(false), { busy, error, run } = useAction();
  const remove = () => run(async () => { const gone = await services.nest.deleteAccount(); if (gone.ok) { await services.reminders.forget(userId); await services.account.signOut(); } return gone; });
  if (!asking) return <TextButton label="Borrar mi cuenta" onPress={() => setAsking(true)} />;
  return <Card><Confirm question="Se borran para siempre tu cuenta y todo lo tuyo. Lo que registraron juntos se queda con tu pareja. ¿Seguro?" yes="Sí, borrar" no="Quedarme" busy={busy} error={error} onYes={remove} onNo={() => setAsking(false)} /></Card>;
}

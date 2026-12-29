import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { MAX_QUANTITY, MAX_THING, checkThing, type Thing, type ThingDraft } from '../../domain/market/market';
import { Field } from '../components/fields';
import { Sheet } from '../components/layout';
import { Label, Pills, Text } from '../components/ui';
import { AISLE_NAMES } from '../copy/market';
import { useCheer } from '../session/CheerProvider';
import { useMarket } from '../session/MarketProvider';
import { useSession } from '../session/SessionProvider';
import { useAction } from '../session/useAction';
import { useSaving } from '../session/useSaving';

export function ThingScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>(), { things } = useMarket(), [old] = useState(() => things.find((thing) => thing.id === id) ?? null);
  if (!old) return <Sheet title="Producto"><Text>Eso ya no está. Quizás tu pareja lo quitó.</Text></Sheet>;
  return <ThingForm old={old} others={things.filter((thing) => thing.id !== old.id)} />;
}

function ThingForm({ old, others }: { old: Thing; others: Thing[] }) {
  const router = useRouter(), { services: { market } } = useSession(), { settled } = useMarket(), saveAndLook = useSaving(), cheer = useCheer(), { id } = old;
  const [draft, setDraft] = useState<ThingDraft>({ name: old.name, quantity: old.quantity, aisle: old.aisle }), form = useAction(() => checkThing(draft, others));
  const change = (part: Partial<ThingDraft>) => setDraft((now) => ({ ...now, ...part })), finish = (text: string) => () => { cheer(text); router.back(); };
  const save = () => form.run(() => saveAndLook(async () => { await settled(); return market.edit(id, draft, others); }), finish('¡Cambio guardado!'));
  const drop = () => form.run(() => saveAndLook(async () => { await settled(); return market.remove(id); }, { gone: [id] }), finish('Listo, lo quitamos'));
  return (
    <Sheet title="Editar producto" form={form} save="Guardar" onSave={() => void save()} drop="Quitar" onDrop={() => void drop()}>
      <Field label="¿Qué es?" name="name" autoComplete="off" maxLength={MAX_THING} value={draft.name} onChangeText={(name) => change({ name })} />
      <Field label="Cantidad" name="quantity" placeholder="Ej.: 2 kilos" autoComplete="off" maxLength={MAX_QUANTITY} value={draft.quantity} onChangeText={(quantity) => change({ quantity })} />
      <View><Label>¿En qué pasillo va?</Label><Pills options={AISLE_NAMES} value={draft.aisle} onPick={(aisle) => change({ aisle })} /></View>
    </Sheet>
  );
}

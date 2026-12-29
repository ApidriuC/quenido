import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { MAX_CHORE, checkChore, draftOf, newChore, usualChores, type Chore, type ChoreDraft } from '../../domain/chores/chores';
import { TimeField, WeekField } from '../components/calendar';
import { Field } from '../components/fields';
import { IconPicker } from '../components/icons';
import { Sheet } from '../components/layout';
import { Label, Pills, Segment, Text } from '../components/ui';
import { useCheer } from '../session/CheerProvider';
import { useChores } from '../session/ChoresProvider';
import { useNest, useSession } from '../session/SessionProvider';
import { useAction } from '../session/useAction';
import { useSaving } from '../session/useSaving';
import { plumes } from '../theme/theme';

type Turn = 'both' | 'me' | 'partner';

export function ChoreScreen() {
  const { id, name, icon } = useLocalSearchParams<{ id?: string; name?: string; icon?: string }>(), { chores } = useChores(), [old] = useState(() => chores.find((chore) => chore.id === id) ?? null);
  if (id && !old) return <Sheet title="Oficio"><Text>Eso ya no está. Quizás tu pareja lo quitó.</Text></Sheet>;
  return <ChoreForm old={old} usual={usualChores([]).find((usual) => usual[0] === name && usual[1] === icon)} />;
}

function ChoreForm({ old, usual }: { old: Chore | null; usual?: [string, string] }) {
  const router = useRouter(), { services: { chores: service }, date } = useSession(), nest = useNest(), { me, partner } = nest, { chores, settled } = useChores(), saveAndLook = useSaving(), cheer = useCheer(), [id] = useState(() => old?.id ?? service.newId());
  const [draft, setDraft] = useState<ChoreDraft>(() => (old ? draftOf(old, date, nest) : { ...newChore(nest), ...(usual && { name: usual[0], icon: usual[1] }) })), form = useAction(() => checkChore(draft));
  const change = (part: Partial<ChoreDraft>) => setDraft((now) => ({ ...now, ...part })), finish = (text: string) => () => { cheer(text); router.back(); };
  const save = () => form.run(() => saveAndLook(async () => { await settled(); return service.save(id, draft, old, nest); }), finish(old ? '¡Oficio actualizado!' : '¡Oficio nuevo en la casa!'));
  const drop = () => form.run(() => saveAndLook(async () => { await settled(); return service.remove(id); }, { gone: [id] }), finish('Listo, lo quitamos'));
  const ideas = old || draft.name ? [] : usualChores(chores), turn: Turn = draft.rotates ? 'both' : draft.who === partner?.userId ? 'partner' : 'me';
  return (
    <Sheet title={old ? 'Editar oficio' : 'Nuevo oficio'} form={form} save="Guardar" onSave={() => void save()} drop={old ? 'Quitar' : undefined} onDrop={() => void drop()}>
      <Field label="¿Qué hay que hacer?" name="name" placeholder="Ej.: barrer" autoComplete="off" maxLength={MAX_CHORE} value={draft.name} onChangeText={(name) => change({ name })} />
      {ideas.length ? <Pills options={ideas.map(([name]) => [name, name])} value="" onPick={(name) => { const idea = ideas.find((one) => one[0] === name)!; change({ name, icon: idea[1] }); }} /> : null}
      <WeekField label="¿Qué días?" value={draft.days} onChange={(days) => change({ days })} />
      {partner ? (
        <>
          <View><Label>¿A quién le toca?</Label><Pills options={[['both', 'Nos turnamos'], ['me', 'Siempre a mí'], ['partner', `Siempre a ${partner.bird.name}`]]} value={turn} onPick={(next: Turn) => change({ rotates: next === 'both', ...(next !== 'both' && { who: next === 'me' ? me.userId : partner.userId }) })} /></View>
          {draft.rotates ? <View><Label>{old ? '¿Quién sigue?' : '¿Quién empieza?'}</Label><Segment options={[[me.userId, me.bird.name], [partner.userId, partner.bird.name]]} value={draft.who ?? me.userId} onPick={(who) => change({ who })} /></View> : null}
        </>
      ) : null}
      <TimeField label="Hora del aviso" none="Sin aviso" value={draft.startsAt} plume={plumes[partner?.bird.color ?? me.bird.color]} onChange={(startsAt) => change({ startsAt })} />
      <IconPicker set="chore" value={draft.icon} onPick={(icon) => change({ icon })} />
    </Sheet>
  );
}

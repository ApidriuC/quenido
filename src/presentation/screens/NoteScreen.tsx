import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, TextInput, View, useWindowDimensions } from 'react-native';
import { longDate } from '../../domain/calendar/dates';
import { MAX_NOTE, checkNote, type NoteDraft } from '../../domain/notes/notes';
import { Swatches } from '../components/fields';
import { FieldIssue, useField } from '../components/form';
import { Fridge } from '../components/Fridge';
import { Sheet } from '../components/layout';
import { Pin } from '../components/NotePaper';
import { Label, Text } from '../components/ui';
import { PAPER_NAMES } from '../copy/swatches';
import { useCheer } from '../session/CheerProvider';
import { useNest, useSession } from '../session/SessionProvider';
import { useAction } from '../session/useAction';
import { useSaving } from '../session/useSaving';
import { color, font } from '../theme/theme';

const NEAR_END = 40, TALL = 780;

function Paper({ draft: { body, paper }, name, day, onWrite }: { draft: NoteDraft; name: string; day: string; onWrite: (body: string) => void }) {
  const { box, wrong, issue, touch } = useField('body'), left = MAX_NOTE - body.length, [focused, setFocused] = useState(false), tall = useWindowDimensions().height >= TALL;
  return (
    <View ref={box} collapsable={false}>
      <View style={[styles.paper, { backgroundColor: paper }, focused && { borderColor: 'rgba(69, 16, 49, 0.35)' }, wrong && { borderColor: '#d3123f' }]}>
        <Pin size={34} />
        <TextInput accessibilityLabel={issue ? `Escribe tu notica. ${issue}` : 'Escribe tu notica'} placeholder="Escribe algo bonito" placeholderTextColor={color.soft} multiline maxLength={MAX_NOTE} maxFontSizeMultiplier={1.35} value={body} onChangeText={(text) => { onWrite(text); touch(); }} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} style={[styles.input, tall && { minHeight: 240 }]} />
        <View style={styles.sign}><Text size={15}><Text weight="semibold" size={15}>{name}</Text>, {day}</Text>{left <= NEAR_END ? <Text size={14}>{left === 1 ? 'Queda 1 letra' : `Quedan ${left}`}</Text> : null}</View>
      </View>
      <FieldIssue>{issue}</FieldIssue>
    </View>
  );
}

export function NoteScreen() {
  const router = useRouter(), { services: { notes }, date } = useSession(), { me } = useNest(), saveAndLook = useSaving(), cheer = useCheer(), [id] = useState(notes.newId);
  const [draft, setDraft] = useState<NoteDraft>({ body: '', paper: '#ffe34d' }), form = useAction(() => checkNote(draft));
  const save = () => form.run(() => saveAndLook(() => notes.leave(id, draft)), () => { cheer('¡Notica pegada!', 'note'); router.back(); });
  return (
    <Sheet full title="Nueva notica" form={form} save="Pegar en la nevera" onSave={() => void save()}>
      <Fridge about="Se despega sola al terminar el día, menos si es favorita." wide={false}>
        <View style={{ flex: 1, gap: 22 }}>
          <Paper draft={draft} name={me.bird.name} day={longDate(date).replace(/^\S+ /, '')} onWrite={(body) => setDraft((now) => ({ ...now, body }))} />
          <View><Label>Color del papel</Label><Swatches options={PAPER_NAMES} value={draft.paper} onPick={(paper) => setDraft((now) => ({ ...now, paper }))} /></View>
        </View>
      </Fridge>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  paper: { paddingTop: 28, paddingHorizontal: 14, paddingBottom: 12, borderRadius: 3, borderWidth: 2, borderColor: 'transparent', transform: [{ rotate: '-1deg' }] },
  input: { minHeight: 150, padding: 0, textAlignVertical: 'top', color: color.ink, fontFamily: font.medium, fontSize: 22, lineHeight: 30, outlineStyle: 'solid', outlineWidth: 0 },
  sign: { flexDirection: 'row', justifyContent: 'space-between', gap: 8, marginTop: 6 },
});

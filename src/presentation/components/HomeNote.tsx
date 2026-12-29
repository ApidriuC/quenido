import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import type { Bird } from '../../domain/nest/nest';
import type { Note } from '../../domain/notes/notes';
import { BirdIcon } from '../art/Bird';
import { NOTE_LASTS, NOTE_REST, notePose } from '../art/idle';
import { Lively } from '../art/Lively';
import { blend } from '../theme/blend';
import { color, plumes } from '../theme/theme';
import { Pop, useGesture } from './motion';
import { Pin } from './NotePaper';
import { Text } from './ui';

const LEAN = -2, PINNED = '50% 0%';

type HomeNoteProps = { note: Note | null; from: Bird | undefined; fresh: number; lines: number; alive: boolean; style?: StyleProp<ViewStyle>; onPress: () => void };
export function HomeNote({ note, from, fresh, lines, alive, style, onPress }: HomeNoteProps) {
  const time = useGesture(NOTE_LASTS, NOTE_REST, alive && fresh > 0);
  if (!note || !from) return <Pressable accessibilityRole="button" accessibilityHint="Abre las noticas" onPress={onPress} style={[style, styles.none]}><Text size={15} tone={color.soft} maxFontSizeMultiplier={1.15}>{from ? `Hoy no hay noticas de ${from.name}` : 'Hoy no hay noticas'}</Text></Pressable>;
  const { body, paper } = note, strip = paper === color.white ? color.sky : blend(paper, color.ink, 0.14), news = fresh > 1 ? `${fresh} nuevas` : 'Nueva';
  return (
    <Lively time={time} pose={(at) => notePose(at, LEAN)} unit={1} foot={PINNED} style={style}>
      <Pop at={note.id}>
        <Pressable accessibilityRole="button" accessibilityLabel={`${fresh ? 'Notica nueva' : 'Notica'} de ${from.name}: ${body}`} accessibilityHint="Abre las noticas" onPress={onPress} style={({ pressed }) => [styles.paper, { backgroundColor: paper }, pressed && styles.pressed]}>
          <View style={[styles.strip, { backgroundColor: strip }]}>
            <BirdIcon plume={plumes[from.color]} size={30} /><Text weight="bold" size={15} numberOfLines={1} maxFontSizeMultiplier={1.1} style={{ flex: 1 }}>{from.name}</Text>
            {fresh ? <View style={styles.badge}><Text weight="semibold" size={13} tone={color.white} maxFontSizeMultiplier={1.1}>{news}</Text></View> : null}
          </View>
          <View style={styles.body}><Text weight="semibold" size={16} numberOfLines={lines} maxFontSizeMultiplier={1.15}>{body}</Text></View>
          <Pin size={28} />
        </Pressable>
      </Pop>
    </Lively>
  );
}

const styles = StyleSheet.create({
  none: { alignSelf: 'flex-start', paddingVertical: 9, paddingHorizontal: 14, borderRadius: 20, backgroundColor: 'rgba(255, 255, 255, 0.55)' },
  paper: { borderRadius: 5, boxShadow: '0px 8px 16px rgba(69, 16, 49, 0.28), 0px 1px 3px rgba(69, 16, 49, 0.2)' },
  pressed: { transform: [{ scale: 0.97 }] },
  strip: { height: 34, flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 8, paddingRight: 8, borderTopLeftRadius: 5, borderTopRightRadius: 5 },
  badge: { paddingVertical: 2, paddingHorizontal: 9, borderRadius: 12, backgroundColor: color.heart },
  body: { paddingTop: 7, paddingBottom: 10, paddingHorizontal: 13 },
});

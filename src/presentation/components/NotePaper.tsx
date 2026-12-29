import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Path, Svg } from 'react-native-svg';
import type { IsoDate } from '../../domain/calendar/dates';
import { timeOf } from '../../domain/calendar/time';
import { writtenOn, type Note } from '../../domain/notes/notes';
import type { Nest } from '../../domain/nest/nest';
import { Heart } from '../art/Scene';
import { hourText } from '../copy/calendar';
import { nearDate, ownerName } from '../copy/money';
import { useCheer } from '../session/CheerProvider';
import { useSession } from '../session/SessionProvider';
import { useAction } from '../session/useAction';
import { useSaving } from '../session/useSaving';
import { color } from '../theme/theme';
import { Unfold } from './motion';
import { Button, ErrorText, Text } from './ui';

const TURNS = [-2, 1.5, 1, -1.5, 2], PINS = [color.heart, color.blue, '#0b8f6d', '#e2451f', '#7a3fe0'];
const HEART = 'M12 20S4 15 4 9a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 6-8 11-8 11z';
const lookOf = (id: string) => Array.from(id).reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % TURNS.length;

export const Pin = ({ fill = color.heart as string, size = 26 }: { fill?: string; size?: number }) => (
  <View pointerEvents="none" aria-hidden style={[styles.pin, { top: -size * 0.35 }]}><Svg width={size} height={(size * 24) / 26} viewBox="-13 -12 26 24"><Heart x={0} y={1} scale={1.35} fill={fill} /></Svg></View>
);

export function NotePaper({ note, nest, now }: { note: Note; nest: Nest; now: IsoDate }) {
  const { services } = useSession(), saveAndLook = useSaving(), cheer = useCheer(), { busy, error, run } = useAction(), [sure, setSure] = useState(false);
  const look = lookOf(note.id), day = writtenOn(note), fresh = day === now, author = ownerName(note.authorId, nest), kept = busy ? !note.kept : note.kept;
  const toggle = () => { setSure(false); void run(() => saveAndLook(() => services.notes.keep(note, nest.me.userId), { stays: true }), () => { if (!note.kept) cheer('¡Notica favorita!'); }); };
  return (
    <View style={[styles.paper, { backgroundColor: note.paper, transform: [{ rotate: `${TURNS[look]}deg` }] }]}>
      <Pin fill={PINS[look]} />
      <Text weight="medium" size={17}>{note.body}</Text>
      <Text weight="semibold" size={14} numberOfLines={1} style={{ marginTop: 8 }}>{author}</Text>
      <View style={styles.foot}>
        <Text size={14} style={{ flex: 1 }}>{fresh ? `Hoy, ${hourText(timeOf(new Date(note.createdAt)))}` : nearDate(day, now)}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={`${note.kept ? 'Quitar de favoritas' : 'Poner en favoritas'}: ${note.body}`} accessibilityState={{ selected: note.kept, busy }} disabled={busy} onPress={() => (note.kept && !fresh ? setSure(!sure) : toggle())} style={styles.heart}>
          <Svg width={24} height={24} viewBox="0 0 24 24"><Path d={HEART} fill={kept ? color.heart : 'none'} stroke={color.ink} strokeWidth={2} strokeLinejoin="round" /></Svg>
        </Pressable>
      </View>
      <Unfold open={sure}><View style={{ gap: 6, paddingBottom: 8 }}><Text size={14}>Es de otro día: si la quitas de favoritas, se borra.</Text><Button label="Sí, quitarla" look="danger" height={44} onPress={toggle} /></View></Unfold>
      <ErrorText>{error}</ErrorText>
    </View>
  );
}

const styles = StyleSheet.create({
  paper: { paddingTop: 24, paddingLeft: 14, paddingRight: 12, paddingBottom: 6, borderRadius: 3 },
  pin: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  foot: { flexDirection: 'row', alignItems: 'center', marginTop: -4 },
  heart: { width: 44, height: 44, marginRight: -8, alignItems: 'center', justifyContent: 'center' },
});

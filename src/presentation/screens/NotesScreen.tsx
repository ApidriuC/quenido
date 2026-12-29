import { useIsFocused, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { keptNotes, notesOf } from '../../domain/notes/notes';
import { MailBird } from '../art/MailBird';
import { Fridge } from '../components/Fridge';
import { Page } from '../components/layout';
import { Slide } from '../components/motion';
import { NotePaper } from '../components/NotePaper';
import { Button, Segment, Text } from '../components/ui';
import { useCells, useSize } from '../components/useSize';
import { useHome, useSession } from '../session/SessionProvider';
import { useUnread } from '../session/UnreadProvider';
import { plumes } from '../theme/theme';

type Board = 'today' | 'kept';
const TEXTS: Record<Board, { about: string; empty: string }> = {
  today: { about: 'Se despegan solas al terminar el día. Las favoritas se quedan.', empty: 'La nevera está vacía. Deja la primera del día.' },
  kept: { about: 'Tus preferidas y las de tu pareja. Estas no se borran.', empty: 'Toca el corazón de una notica y la verás aquí.' },
};

export function NotesScreen() {
  const router = useRouter(), { nest, notes } = useHome(), { date } = useSession(), [board, setBoard] = useState<Board>('today'), cells = useCells(), size = useSize(), { look } = useUnread(), focused = useIsFocused();
  useEffect(() => { if (focused) look(); }, [focused, look]);
  const list = board === 'today' ? notesOf(notes, date) : keptNotes(notes), { about, empty } = TEXTS[board];
  return (
    <Page foot={<Button label="Dejar una notica" height={54} onPress={() => router.push('/note')} />}>
      <View style={styles.head}>
        <View style={{ flex: 1 }}><Text weight="bold" size={34} accessibilityRole="header">Noticas</Text><Text>Pegadas en nuestra nevera</Text></View>
        <MailBird plume={plumes[nest.partner?.bird.color ?? nest.me.bird.color]} width={104} alive={focused} />
      </View>
      <View style={size === 'desk' && { width: 380 }}><Segment options={[['today', 'De hoy'], ['kept', 'Favoritas']]} value={board} onPick={setBoard} /></View>
      <Slide at={board === 'today' ? 0 : 1} style={styles.board}>
        <Fridge about={about} wide={size === 'desk'}>
          {list.length ? Array.from({ length: cells }, (_, side) => <View key={side} style={[styles.column, { marginTop: (side % 2) * 18 }]}>{list.filter((_, i) => i % cells === side).map((note) => <NotePaper key={note.id} note={note} nest={nest} now={date} />)}</View>) : <Text weight="medium" size={17} style={{ flex: 1 }}>{empty}</Text>}
        </Fridge>
      </Slide>
    </Page>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  board: { flexGrow: 1 },
  column: { flex: 1, gap: 24 },
});

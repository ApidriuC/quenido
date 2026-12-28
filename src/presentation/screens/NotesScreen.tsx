import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { keptNotes, notesOf } from '../../domain/notes/notes';
import { MailBird } from '../art/Scene';
import { Page } from '../components/layout';
import { Slide } from '../components/motion';
import { NotePaper } from '../components/NotePaper';
import { Button, Segment, Text } from '../components/ui';
import { useHome, useSession } from '../session/SessionProvider';
import { color, plumes } from '../theme/theme';

type Board = 'today' | 'kept';
const TEXTS: Record<Board, { about: string; empty: string }> = {
  today: { about: 'Se despegan solas al terminar el día. Las favoritas se quedan.', empty: 'La nevera está vacía. Deja la primera del día.' },
  kept: { about: 'Tus preferidas y las de tu pareja. Estas no se borran.', empty: 'Toca el corazón de una notica y la verás aquí.' },
};

export function NotesScreen() {
  const router = useRouter(), { nest, notes } = useHome(), { date } = useSession(), [board, setBoard] = useState<Board>('today');
  const list = board === 'today' ? notesOf(notes, date) : keptNotes(notes), { about, empty } = TEXTS[board];
  return (
    <Page foot={<Button label="Dejar una notica" height={54} onPress={() => router.push('/note')} />}>
      <View style={styles.head}>
        <View style={{ flex: 1 }}><Text weight="bold" size={34} accessibilityRole="header">Noticas</Text><Text>Pegadas en nuestra nevera</Text></View>
        <MailBird plume={plumes[nest.partner?.bird.color ?? nest.me.bird.color]} width={104} />
      </View>
      <Segment options={[['today', 'De hoy'], ['kept', 'Favoritas']]} value={board} onPick={setBoard} />
      <Slide at={board === 'today' ? 0 : 1} style={styles.board}>
        <Text size={15} style={{ marginHorizontal: 4 }}>{about}</Text>
        <View style={styles.fridge}>
          <View style={styles.handle} aria-hidden />
          {list.length ? [0, 1].map((side) => <View key={side} style={[styles.column, { marginTop: side * 18 }]}>{list.filter((_, i) => i % 2 === side).map((note) => <NotePaper key={note.id} note={note} nest={nest} now={date} />)}</View>) : <Text weight="medium" size={17} style={{ flex: 1, paddingLeft: 8 }}>{empty}</Text>}
        </View>
      </Slide>
    </Page>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  board: { flexGrow: 1, gap: 12 },
  fridge: { flexGrow: 1, minHeight: 200, flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingTop: 26, paddingLeft: 12, paddingRight: 26, paddingBottom: 20, borderRadius: 30, backgroundColor: color.mint },
  handle: { position: 'absolute', right: 8, top: 44, width: 8, height: 120, borderRadius: 4, backgroundColor: color.white },
  column: { flex: 1, gap: 24 },
});

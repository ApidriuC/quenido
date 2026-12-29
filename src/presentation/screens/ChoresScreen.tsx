import { useIsFocused, useRouter } from 'expo-router';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { longDate } from '../../domain/calendar/dates';
import { comingDays, myPending, theirPending, usualChores, type Chore } from '../../domain/chores/chores';
import { BirdIcon } from '../art/Bird';
import { ChoreBirds } from '../art/ChoreBirds';
import { iconOf } from '../art/icons';
import { JobRow, RuleRow } from '../components/chores';
import { Badge } from '../components/icons';
import { Columns, Page } from '../components/layout';
import { NARROW } from '../components/money';
import { Button, Card, ErrorText, PLUS, RoundButton, Text } from '../components/ui';
import { useSize } from '../components/useSize';
import { dayText, headline, ruleText } from '../copy/chores';
import { useChores } from '../session/ChoresProvider';
import { useNest, useSession } from '../session/SessionProvider';
import { color, plumes } from '../theme/theme';

const ADD = 'Nuevo oficio', FEW = 6;

export function ChoresScreen() {
  const router = useRouter(), focused = useIsFocused(), nest = useNest(), { me, partner } = nest, { date } = useSession(), { chores, jobs, error } = useChores(), desk = useSize() === 'desk', narrow = useWindowDimensions().width < NARROW;
  const create = (usual?: [string, string]) => () => router.push({ pathname: '/chore', params: usual ? { name: usual[0], icon: usual[1] } : {} }), edit = (chore: Chore) => () => router.push({ pathname: '/chore', params: { id: chore.id } });
  const mine = plumes[me.bird.color], theirs = partner && plumes[partner.bird.color], busy = myPending(jobs).length > 0, { title, note } = headline(jobs, partner);

  const today = (
    <>
      <View style={[styles.hero, { backgroundColor: busy ? color.yellow : color.mint }]}>
        <ChoreBirds alive={focused} mine={mine} theirs={theirs} busy={busy} theirsBusy={theirPending(jobs).length > 0} width={narrow ? 126 : 158} />
        <View style={{ flex: 1 }}><Text weight="bold" size={narrow ? 19 : 21}>{title}</Text><Text size={15} style={{ marginTop: 2 }}>{note}</Text></View>
      </View>
      <ErrorText>{error}</ErrorText>
      {jobs.length ? (
        <Card style={styles.card}>
          <Text weight="bold" size={20} accessibilityRole="header">Hoy</Text>
          {jobs.map((job) => <JobRow key={job.chore.id} job={job} />)}
          {partner && jobs.some((job) => !job.done) ? <Text size={15} tone={color.soft} style={{ marginTop: 4 }}>Toca un pajarito para cambiar el turno.</Text> : null}
        </Card>
      ) : null}
    </>
  );
  const cell = (list: Chore[], whose: string, day: string) => (
    <View style={styles.cell}>{list.map((chore) => { const { d, tone } = iconOf(chore.icon); return <Pressable key={chore.id} accessibilityRole="button" accessibilityLabel={`${day}: ${chore.name}, ${whose}`} accessibilityHint="Abre el oficio para editarlo" onPress={edit(chore)} style={styles.small}><Badge d={d} tone={tone} size={34} /></Pressable>; })}</View>
  );
  const ahead = (
    <>
      <Card style={styles.card}>
        <Text weight="bold" size={20} accessibilityRole="header" style={{ marginBottom: 4 }}>Los próximos días</Text>
        {partner ? <View style={styles.day}><View style={styles.when} />{[me, partner].map(({ userId, bird }) => <View key={userId} style={styles.who}><BirdIcon plume={plumes[bird.color]} size={34} flip={userId !== me.userId} /><Text weight="semibold" size={15} numberOfLines={1} style={{ flex: 1 }}>{bird.name}</Text></View>)}</View> : null}
        {comingDays(chores, date, nest).map((day) => (
          <View key={day.date} style={[styles.day, styles.line]}>
            <Text weight="semibold" size={15} style={styles.when}>{dayText(day.date, date)}</Text>
            {cell(day.mine, 'te toca a ti', longDate(day.date))}{partner ? cell(day.theirs, `le toca a ${partner.bird.name}`, longDate(day.date)) : null}
          </View>
        ))}
      </Card>
      <Card style={styles.card}>
        <Text weight="bold" size={20} accessibilityRole="header" style={{ marginBottom: 2 }}>Todos los oficios</Text>
        {chores.map((chore) => <RuleRow key={chore.id} chore={chore} note={ruleText(chore, nest)} onPress={edit(chore)} />)}
      </Card>
      <Text size={15} style={{ marginHorizontal: 4 }}>{partner ? 'Los turnos se reparten solos. A la hora de cada oficio, el aviso le llega a quien le toca.' : 'Cuando llegue tu pareja, se los pueden turnar.'}</Text>
    </>
  );
  const start = (
    <Card style={styles.start}>
      <ChoreBirds alive={focused} mine={mine} theirs={theirs} busy theirsBusy width={214} />
      <Text weight="bold" size={22} style={{ textAlign: 'center' }}>{partner ? 'Repartan los oficios' : 'Arma los oficios de la casa'}</Text>
      <Text style={{ textAlign: 'center' }}>{partner ? 'Escojan qué hay que hacer y qué días. Los turnos se arman solos.' : 'Escoge qué hay que hacer y qué días. Cuando llegue tu pareja, se los turnan.'}</Text>
      <View style={styles.usual}>{usualChores(chores).slice(0, FEW).map((usual) => <Button key={usual[0]} label={`+ ${usual[0]}`} spoken={`Agregar ${usual[0].toLowerCase()}`} look="yellow" height={44} style={{ paddingHorizontal: 14 }} onPress={create(usual)} />)}</View>
      <Button label="Crear otro" look="ghost" height={48} style={{ alignSelf: 'stretch' }} onPress={create()} />
    </Card>
  );
  return (
    <Page>
      <View style={styles.head}><Text weight="bold" size={34} accessibilityRole="header" style={{ flex: 1 }}>Oficios</Text><RoundButton label={ADD} d={PLUS} back={color.blue} stroke={color.white} onPress={create()} /></View>
      {!chores.length ? <>{start}<ErrorText>{error}</ErrorText></> : desk ? <Columns left={today} right={ahead} /> : <>{today}{ahead}</>}
    </Page>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  hero: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, paddingLeft: 12, paddingRight: 16, borderRadius: 28 },
  card: { paddingVertical: 12, paddingHorizontal: 14 },
  day: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  line: { minHeight: 48, borderTopWidth: 2, borderTopColor: color.blush },
  when: { width: 58 },
  who: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 4 },
  cell: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', columnGap: 4 },
  small: { height: 44, justifyContent: 'center' },
  start: { alignItems: 'center', gap: 10, paddingVertical: 20 },
  usual: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginVertical: 6 },
});

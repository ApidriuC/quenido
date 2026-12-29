import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { Svg } from 'react-native-svg';
import { myPending, theirPending, type Chore, type Job } from '../../domain/chores/chores';
import { BirdIcon } from '../art/Bird';
import { Heart } from '../art/Scene';
import { jobText } from '../copy/chores';
import { useCheer } from '../session/CheerProvider';
import { useChores } from '../session/ChoresProvider';
import { useNest } from '../session/SessionProvider';
import { color, plumes } from '../theme/theme';
import { onSpace } from './fields';
import { Chip } from './icons';
import { Enter } from './motion';
import { Glyph, Text, TICK } from './ui';

// Marca un oficio y celebra, más todavía si era el último de la persona.
function useFinish() {
  const { jobs, mark } = useChores(), cheer = useCheer();
  return ({ chore, done, mine }: Job) => {
    mark(chore, !done);
    if (!done) cheer(mine && myPending(jobs).length === 1 ? '¡Terminaste lo de hoy!' : `¡${chore.name}, listo!`, 'chore');
  };
}

const HEART = '-13 -12 26 24';

export function JobRow({ job }: { job: Job }) {
  const { me, partner } = useNest(), { pass, thank } = useChores(), finish = useFinish(), { chore, mine, done } = job, { name, icon, thanked } = chore, text = jobText(job, partner), flip = () => finish(job);
  const holder = mine ? me : partner, other = mine ? partner : me, lower = name.charAt(0).toLowerCase() + name.slice(1);
  return (
    <View style={styles.row}>
      <Pressable role="checkbox" aria-checked={done} accessibilityLabel={`${name}. ${text}`} onPress={flip} {...onSpace(flip)} style={styles.job}>
        <View style={[styles.box, done && styles.ticked]}>{done ? <Glyph d={TICK} size={19} width={3.4} /> : null}</View><Chip icon={icon} />
        <View style={{ flex: 1 }}><Text weight="semibold" tone={done ? color.soft : color.ink} style={done && { textDecorationLine: 'line-through' }}>{name}</Text><Text size={14} tone={color.soft}>{text}</Text></View>
      </Pressable>
      {!done && holder && other ? (
        <Enter key={holder.userId} zoom={0.6} lasts={260}><Pressable accessibilityRole="button" accessibilityLabel={`Pasarle ${lower} a ${other.bird.name}`} onPress={() => pass(chore)} style={[styles.round, { backgroundColor: plumes[holder.bird.color].tint }]}><BirdIcon plume={plumes[holder.bird.color]} size={42} flip={!mine} /></Pressable></Enter>
      ) : done && !mine && partner?.userId === chore.doneBy ? (
        <Pressable accessibilityRole="button" accessibilityLabel={thanked ? `Ya le diste las gracias a ${partner.bird.name}` : `Darle las gracias a ${partner.bird.name}`} disabled={thanked} onPress={() => thank(chore)} style={[styles.round, { backgroundColor: thanked ? color.heart : color.blush }]}><Svg width={28} height={26} viewBox={HEART}><Heart x={0} y={1} scale={1.35} fill={thanked ? color.white : color.heart} /></Svg></Pressable>
      ) : done && mine && thanked ? <Enter zoom={0.4}><View aria-hidden style={styles.round}><Svg width={28} height={26} viewBox={HEART}><Heart x={0} y={1} scale={1.35} /></Svg></View></Enter> : null}
    </View>
  );
}

export function RuleRow({ chore, note, onPress }: { chore: Chore; note: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Editar ${chore.name}. ${note}`} onPress={onPress} style={styles.job}>
      <Chip icon={chore.icon} /><View style={{ flex: 1 }}><Text weight="semibold">{chore.name}</Text><Text size={14} tone={color.soft}>{note}</Text></View><Glyph d="M9 5l7 7-7 7" size={18} stroke={color.soft} />
    </Pressable>
  );
}

export function NextJob() {
  const router = useRouter(), { partner } = useNest(), { jobs } = useChores(), finish = useFinish(), mine = myPending(jobs), left = theirPending(jobs).length, [first] = mine, had = jobs.some((job) => job.mine), see = () => router.navigate('/chores');
  if (!jobs.length) return null;
  const title = first ? first.chore.name : had ? 'Terminaste lo de hoy' : 'Hoy no te toca nada', rest = mine.length - 1;
  const note = first ? `Hoy te toca a ti${rest ? ` y ${rest} más` : ''}` : left && partner ? `A ${partner.bird.name} le ${left === 1 ? 'falta 1' : `faltan ${left}`}` : 'La casa quedó al día';
  return (
    <View style={styles.next}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${title}. ${note}`} accessibilityHint="Abre los oficios" onPress={see} style={[styles.job, { minHeight: 44 }]}>
        <Chip icon={first?.chore.icon ?? 'escoba'} size={44} /><View style={{ flex: 1 }}><Text weight="semibold" size={17}>{title}</Text><Text size={15} tone={color.soft}>{note}</Text></View>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={first ? `Marcar como hecho: ${first.chore.name}` : 'Ver los oficios'} onPress={first ? () => finish(first) : see} style={[styles.act, { backgroundColor: first ? color.blue : '#c5f1e2' }]}><Text weight="semibold" size={15} tone={first ? color.white : '#0c4a38'}>{first ? 'Listo' : 'Ver'}</Text></Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 5 },
  job: { flex: 1, minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 10 },
  box: { width: 30, height: 30, borderWidth: 2.5, borderColor: color.ink, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  ticked: { borderColor: color.green, backgroundColor: color.green },
  round: { width: 50, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center' },
  next: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10, paddingLeft: 12, paddingRight: 14, borderRadius: 28, backgroundColor: color.white },
  act: { width: 76, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
});

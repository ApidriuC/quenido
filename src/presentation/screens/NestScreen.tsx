import { useIsFocused, useLocalSearchParams } from 'expo-router';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { nextDecor } from '../../domain/streak/streak';
import { Couple } from '../art/Couple';
import { BackDecor, FarDecor, FrontDecor } from '../art/decor';
import { EGG_YELLOW, PeekingEgg } from '../art/Egg';
import { NestBird } from '../art/Lively';
import { Scene } from '../art/Scene';
import { Stage } from '../art/stage';
import { Columns, Page } from '../components/layout';
import { useStill } from '../components/motion';
import { DecorTile, NextDecor, StreakCard } from '../components/streak';
import { ErrorText, Text } from '../components/ui';
import { useSize } from '../components/useSize';
import { DECOR_WORDS } from '../copy/streak';
import { listed } from '../copy/words';
import { useNest } from '../session/SessionProvider';
import { useStreak } from '../session/StreakProvider';
import { plumes } from '../theme/theme';

const TITLE = 46, BALLOON = 166, FLOOR = 94, WIDE = 1200;

export function NestScreen() {
  const { me, partner } = useNest(), { decor, shown, error } = useStreak(), { top } = useSafeAreaInsets(), { width } = useWindowDimensions(), size = useSize(), desk = size === 'desk', still = useStill(), focused = useIsFocused(), alive = focused && !still;
  const { at } = useLocalSearchParams<{ at?: string }>(), next = nextDecor(decor), won = decor.filter((one) => one.won).length, mine = plumes[me.bird.color], crowned = shown.includes('coronas'), header = Math.max(top, 20), nestY = ((header + TITLE) * 390) / width + BALLOON;
  const label = `Nuestro nido${shown.length ? ` con ${listed(shown.map((id) => DECOR_WORDS[id].name.toLowerCase()))}` : ''}`;
  const scene = (height: number, y: number, scale: number, sun: [number, number]) => (
    <Scene height={height} nestY={y} scale={scale} sun={sun} label={label} far={<FarDecor shown={shown} />} front={<FrontDecor shown={shown} alive={alive} />}>
      <BackDecor shown={shown} alive={alive} />{partner ? <Couple alive={alive} mine={mine} theirs={plumes[partner.bird.color]} crowned={crowned} /> : <><NestBird x={136} y={236} plume={mine} alive={alive} crowned={crowned} /><PeekingEgg x={256} y={240} flip look={EGG_YELLOW} /></>}
    </Scene>
  );
  const title = <Text weight="bold" size={desk ? 32 : 30} accessibilityRole="header" style={[styles.title, { top: desk ? 26 : header + 4 }, desk && { left: 30 }]}>Nuestro nido</Text>;
  const art = size === 'phone' ? <View>{scene(nestY + FLOOR, nestY, 1, [256, nestY - 182])}{title}</View> : <View style={[styles.hero, desk && styles.framed]}><Stage.Provider value={0}>{scene(300, 222, 0.95, [420, 72])}</Stage.Provider>{title}</View>;
  const cells = size === 'tablet' || width >= WIDE ? 4 : 2;
  const now = <><StreakCard />{next ? <NextDecor decor={next} /> : null}</>;
  const shelf = (
    <>
      <View style={styles.head}><Text weight="bold" size={20} accessibilityRole="header">Adornos</Text><Text size={15}>{`${won} de ${decor.length}`}</Text></View>
      <ErrorText>{error}</ErrorText>
      <View style={styles.grid}>{decor.map((one) => <DecorTile key={one.id} decor={one} share={cells} />)}</View>
      <Text size={15} style={{ marginHorizontal: 4 }}>{won ? 'Toca un adorno para ponerlo o guardarlo. Lo que ganan se queda en el nido, aunque la racha vuelva a empezar.' : 'Lo que ganan se queda en el nido, aunque la racha vuelva a empezar.'}</Text>
    </>
  );
  return <Page art={art} lift={at}>{desk ? <Columns left={now} right={shelf} /> : <>{now}{shelf}</>}</Page>;
}

const styles = StyleSheet.create({
  title: { position: 'absolute', left: 22 },
  hero: { height: 330 },
  framed: { borderRadius: 32, overflow: 'hidden' },
  head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: 4, marginHorizontal: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', margin: -5 },
});

import { useEffect, useState } from 'react';
import { Animated, Easing } from 'react-native';
import { Circle, Ellipse, G, Path, Rect, Svg } from 'react-native-svg';
import type { DecorId } from '../../domain/streak/streak';
import { Crown } from './Crown';
import { BLINKS, bulbs, flagLine, petalSpots, RIBBONS, turnAt } from './garlands';
import { Heart, Nest } from './Scene';
import { useView } from './stage';

const SWAY_LASTS = 5200, BLINK_EVERY = 650;

const LEAF = 'M0 0C4 -9 14 -10 20 -7C18 2 9 6 0 0Z', PETALS = petalSpots();

const Petals = ({ fill }: { fill: string }) => <>{PETALS.map(([x, y]) => <Circle key={`${x}`} cx={x} cy={y} r={5.8} fill={fill} />)}<Circle r={4.6} fill="#ffb52e" /></>;
const Bud = ({ x, y, size, fill }: { x: number; y: number; size: number; fill: string }) => <G transform={`translate(${x} ${y}) scale(${size})`}><Petals fill={fill} /></G>;
const Bloom = ({ x, y, size, fill }: { x: number; y: number; size: number; fill: string }) => (
  <G transform={`translate(${x} ${y}) scale(${size})`}><Path d="M0 4V30M0 22C5 15 10 15 13 17M0 25C-5 19 -9 19 -12 21" stroke="#176b52" strokeWidth={3.5} strokeLinecap="round" fill="none" /><Petals fill={fill} /></G>
);
const Leaf = ({ x, y, turn }: { x: number; y: number; turn: number }) => <Path transform={`translate(${x} ${y}) rotate(${turn})`} d={LEAF} fill="#3fc39f" stroke="#176b52" strokeWidth={1.5} />;

const Flowers = () => (
  <>
    <Bloom x={16} y={306} size={1} fill="#fff" /><Bloom x={46} y={316} size={0.9} fill="#ff7aa8" /><Bloom x={114} y={326} size={0.7} fill="#fff" />
    <Leaf x={78} y={264} turn={-20} /><Leaf x={82} y={268} turn={160} /><Bud x={84} y={264} size={0.95} fill="#ff7aa8" /><Bud x={102} y={272} size={0.75} fill="#fff" />
    <Leaf x={308} y={266} turn={-10} /><Bud x={308} y={264} size={0.95} fill="#fff" /><Bud x={290} y={272} size={0.75} fill="#ff7aa8" />
  </>
);

const { wire, spots } = bulbs();
function Lights({ alive }: { alive: boolean }) {
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    if (!alive) return;
    const timer = setInterval(() => setTurn((old) => (old + 1) % BLINKS), BLINK_EVERY);
    return () => clearInterval(timer);
  }, [alive]);
  return (
    <>
      <Path d={wire} stroke="#451031" strokeWidth={2.4} fill="none" />
      {spots.map(({ x, y, fill }, i) => (
        <G key={x} transform={`translate(${x} ${y})`}><Circle cy={9} r={11} fill={fill} opacity={!alive ? 0.5 : i % BLINKS === turn ? 0.85 : 0.28} /><Rect x={-3} y={-1} width={6} height={5} rx={1.5} fill="#451031" /><Path d="M0 3C5 5 6 9 5 12A5 5 0 0 1 -5 12C-6 9 -5 5 0 3Z" fill={fill} /></G>
      ))}
    </>
  );
}

const Ribbons = ({ line }: { line: Parameters<typeof flagLine>[0] }) => { const { cord, flags } = flagLine(line); return <><Path d={cord} stroke="#fff" strokeWidth={3} fill="none" />{flags.map(({ d, fill }) => <Path key={d} d={d} fill={fill} />)}</>; };
const Pole = ({ x }: { x: number }) => <><Rect x={x - 3} y={176} width={6} height={116} rx={3} fill="#94501f" /><Circle cx={x} cy={176} r={6} fill="#ffd63d" /></>;

function Balloon({ alive }: { alive: boolean }) {
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    if (!alive) return;
    const time = new Animated.Value(0), id = time.addListener(({ value }) => setTurn(turnAt(value))), run = Animated.loop(Animated.timing(time, { toValue: 1, duration: SWAY_LASTS, easing: Easing.linear, useNativeDriver: false }));
    run.start();
    return () => { run.stop(); time.removeListener(id); };
  }, [alive]);
  return (
    <G transform={`translate(334 126) rotate(${turn})`}>
      <Path d="M-9 26L-6 38M9 26L6 38" stroke="#7a3a1c" strokeWidth={2} />
      <Path d="M0 -26C18 -26 27 -13 27 0C27 14 12 22 9 28H-9C-12 22 -27 14 -27 0C-27 -13 -18 -26 0 -26Z" fill="#ff6148" /><Path d="M0 -26C10 -26 14 -13 14 0C14 14 6 22 5 28H-5C-6 22 -14 14 -14 0C-14 -13 -10 -26 0 -26Z" fill="#ffd63d" />
      <Heart x={0} y={1} scale={1.05} /><Path d="M-9 38H9L7 50H-7Z" fill="#b8692e" /><Path d="M-9 38H9L8.5 42H-8.5Z" fill="#7a3a1c" />
    </G>
  );
}

const Cottage = () => (
  <G transform="translate(28 0)">
    <Path d="M-4 236H4V318H-4Z" fill="#94501f" /><Ellipse cy={318} rx={15} ry={4} fill="#1f8a6b" opacity={0.5} />
    <Path d="M-21 206H21V242A5 5 0 0 1 16 247H-16A5 5 0 0 1 -21 242Z" fill="#fff" /><Path d="M-28 210L0 180L28 210Z" fill="#e2451f" /><Path d="M0 180L28 210H0Z" fill="#bb3210" />
    <Heart x={0} y={224} scale={1.35} fill="#451031" /><Path d="M-9 240H9" stroke="#94501f" strokeWidth={4} strokeLinecap="round" />
  </G>
);

const Mailbox = () => (
  <G transform="translate(362 0)">
    <Path d="M-4 264H4V300H-4Z" fill="#94501f" /><Path d="M-22 268V248A14 14 0 0 1 -8 234H10A14 14 0 0 1 24 248V268Z" fill="#2b50f0" /><Path d="M-22 268V248A14 14 0 0 1 6 248V268Z" fill="#1c37b0" />
    <Heart x={-8} y={253} scale={0.95} fill="#ffd0e1" /><Path d="M15 250V226H26L22 231L26 236H15" fill="#ffd63d" stroke="#ffd63d" strokeWidth={2.5} strokeLinejoin="round" />
  </G>
);

const Rainbow = () => <G fill="none" strokeWidth={13}>{['#e01e63', '#ff9238', '#ffd63d', '#3fc39f', '#4d8bff'].map((stroke, i) => <Path key={stroke} d={`M${40 + i * 13} 268A${156 - i * 13} ${156 - i * 13} 0 0 1 ${352 - i * 13} 268`} stroke={stroke} />)}</G>;

type Shown = { shown: DecorId[]; alive?: boolean };
export const FarDecor = ({ shown }: Shown) => (shown.includes('arcoiris') ? <Rainbow /> : null);

export function BackDecor({ shown, alive = false }: Shown) {
  const { open } = useView(0);
  return (
    <>
      {shown.includes('banderines') ? <>{open ? <><Pole x={-14} /><Pole x={404} /></> : null}<Ribbons line={RIBBONS} /></> : null}
      {shown.includes('globo') ? <Balloon alive={alive} /> : null}{shown.includes('casita') ? <Cottage /> : null}{shown.includes('buzon') ? <Mailbox /> : null}
    </>
  );
}

export const FrontDecor = ({ shown, alive = false }: Shown) => <>{shown.includes('flores') ? <Flowers /> : null}{shown.includes('luces') ? <Lights alive={alive} /> : null}</>;

const VIEWS: Record<DecorId, string> = { flores: '0 0 120 72', luces: '56 240 280 104', globo: '274 88 120 92', buzon: '304 218 120 88', banderines: '0 0 120 72', casita: '-62 172 180 154', arcoiris: '6 100 380 178', coronas: '-60 -42 120 60' };

const portrait = (id: DecorId) => {
  switch (id) {
    case 'flores': return <><Bloom x={30} y={28} size={1.25} fill="#fff" /><Bloom x={62} y={22} size={1.45} fill="#ff7aa8" /><Bloom x={94} y={30} size={1.2} fill="#ffd63d" /></>;
    case 'luces': return <><Nest /><Lights alive={false} /></>;
    case 'banderines': return <Ribbons line={{ from: -4, to: 124, y: 14, sag: 9, count: 5 }} />;
    case 'coronas': return <><G transform="translate(-24 4) scale(0.85) rotate(-6)"><Crown /></G><G transform="translate(26 8) scale(0.85) rotate(6)"><Crown /></G></>;
    case 'arcoiris': return <Rainbow />;
    default: return <BackDecor shown={[id]} />;
  }
};

export const DecorPicture = ({ id, width, height }: { id: DecorId; width: number; height: number }) => <Svg width={width} height={height} viewBox={VIEWS[id]} aria-hidden>{portrait(id)}</Svg>;

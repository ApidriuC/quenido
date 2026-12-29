import type { ReactNode } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { Circle, Ellipse, G, Path, Rect, Svg } from 'react-native-svg';
import { along, useBlinks, useGesture } from '../components/motion';
import type { Plume } from '../theme/theme';
import { Bird } from './Bird';
import { IDLE_LASTS, IDLE_REST, idlePose, letterPose } from './idle';
import { Lively } from './Lively';
import { Cloud, Heart, Tree } from './Scene';

const PETALS = [0, 72, 144, 216, 288].map((turn) => { const at = (turn * Math.PI) / 180; return [Math.sin(at) * 6.5, -Math.cos(at) * 6.5] as const; });
const Flower = ({ x, y, fill, scale = 1 }: { x: number; y: number; fill: string; scale?: number }) => (
  <G transform={`translate(${x} ${y}) scale(${scale})`}>
    <Path d="M0 0V24" stroke="#1f8f70" strokeWidth={3} strokeLinecap="round" />
    {PETALS.map(([cx, cy], i) => <Circle key={i} cx={cx} cy={cy} r={5} fill={fill} />)}<Circle cx={0} cy={0} r={4.5} fill="#ff9d1c" />
  </G>
);
const Grass = ({ x, y }: { x: number; y: number }) => <Path transform={`translate(${x} ${y})`} d="M0 0C-1-7-4-11-8-14M0 0V-17M0 0C1-7 4-11 8-14" stroke="#2aa583" strokeWidth={3.5} strokeLinecap="round" fill="none" />;

const Field = () => (
  <Svg width="100%" height="100%" viewBox="0 0 358 232" style={StyleSheet.absoluteFill}>
    <Rect width={358} height={232} fill="#ff9cc3" />
    <Circle cx={290} cy={56} r={44} fill="#ffb4d1" /><Circle cx={290} cy={56} r={27} fill="#ffd63d" />
    <Cloud x={34} y={58} scale={0.85} /><Cloud x={238} y={98} scale={0.55} />
    <Tree x={36} y={138} scale={0.8} /><Tree x={74} y={132} scale={1.05} /><Tree x={318} y={150} scale={0.9} />
    <Path d="M-1 146C60 108 120 108 180 140S300 174 359 142V232H-1Z" fill="#7fdcc0" />
    <Path d="M-1 180C60 160 130 160 180 174S300 192 359 174V232H-1Z" fill="#3fc39f" />
    <Grass x={92} y={202} /><Grass x={268} y={204} /><Grass x={18} y={222} /><Grass x={338} y={218} />
    <Flower x={52} y={190} fill="#ffffff" /><Flower x={300} y={194} fill="#ffe34d" scale={1.1} /><Flower x={110} y={210} fill="#ffd0e1" scale={0.9} /><Flower x={246} y={212} fill="#ffffff" scale={0.8} />
    <Ellipse cx={179} cy={207} rx={42} ry={6} fill="#451031" opacity={0.2} />
  </Svg>
);

const RISE = 24;
export function Portrait({ plume, label, alive }: { plume: Plume; label: string; alive: boolean }) {
  const time = useGesture(IDLE_LASTS, IDLE_REST, alive), shut = useBlinks(alive) === 0, layer = (art: ReactNode) => <Svg width="100%" height="100%" viewBox="0 0 358 232">{art}</Svg>;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={{ width: '100%', aspectRatio: 358 / 232 }}>
      <Field />
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: along(time, (at) => letterPose(at).glow), transform: [{ translateY: along(time, (at) => -letterPose(at).rise * RISE) }] }]}>{layer(<><Heart x={226} y={92} scale={1} /><Heart x={246} y={76} scale={0.6} fill="#fff" /></>)}</Animated.View>
      <Lively time={time} pose={idlePose} unit={1} foot="50% 89%" style={StyleSheet.absoluteFill}>{layer(<Bird x={179} y={149} plume={plume} asleep={shut} />)}</Lively>
    </View>
  );
}

// Cada franja se dibuja varias veces seguidas para que pueda correr sin que se note dónde vuelve a empezar.
type Strip = { width: number; height: number; children: ReactNode };
type Run = { scale: number; times: number };
const Repeat = ({ width, height, scale, times, children }: Strip & Run) => (
  <Svg width={width * times * scale} height={height * scale} viewBox={`0 0 ${width * times} ${height}`}>{Array.from({ length: times }, (_, i) => <G key={i} transform={`translate(${width * i} 0)`}>{children}</G>)}</Svg>
);

export const SKY = { width: 480, top: 120 }, HILLS = { width: 390, top: 340 }, LAWN = { width: 390, top: 440 };

export const Clouds = ({ scale, times }: Run) => (
  <Repeat width={SKY.width} height={200} scale={scale} times={times}><Cloud x={40} y={60} scale={0.9} /><Cloud x={226} y={140} scale={0.7} /><Cloud x={384} y={46} scale={0.6} /></Repeat>
);

export const Hills = ({ scale, times }: Run) => (
  <Repeat width={HILLS.width} height={220} scale={scale} times={times}>
    <Tree x={70} y={78} scale={0.8} /><Tree x={108} y={76} scale={1.05} /><Tree x={300} y={116} scale={0.9} />
    <Path d="M-1 100C65 60 130 60 195 100S325 140 391 100V220H-1Z" fill="#7fdcc0" />
  </Repeat>
);

export const Lawn = ({ scale, times }: Run) => (
  <Repeat width={LAWN.width} height={440} scale={scale} times={times}>
    <Path d="M-1 40C65 18 130 18 195 40S325 62 391 40V440H-1Z" fill="#3fc39f" />
    <Grass x={34} y={84} /><Grass x={228} y={92} /><Grass x={330} y={104} /><Grass x={120} y={150} /><Grass x={286} y={196} /><Grass x={56} y={262} /><Grass x={196} y={318} /><Grass x={352} y={330} />
    <Flower x={84} y={116} fill="#ffffff" /><Flower x={274} y={132} fill="#ffd0e1" scale={1.1} /><Flower x={178} y={196} fill="#ffe34d" scale={1.2} /><Flower x={344} y={236} fill="#ffffff" scale={1.3} /><Flower x={112} y={300} fill="#ffd0e1" scale={1.4} />
    <Heart x={242} y={278} scale={0.9} />
  </Repeat>
);

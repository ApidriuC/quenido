import type { ReactNode } from 'react';
import { Circle, G, Path, Rect, Svg } from 'react-native-svg';
import type { Plume } from '../theme/theme';
import { Bird } from './Bird';

export const Heart = ({ x, y, scale, fill = '#e01e63' }: { x: number; y: number; scale: number; fill?: string }) => (
  <Path transform={`translate(${x} ${y}) scale(${scale})`} d="M0 7C-12-1-8-11 0-5 8-11 12-1 0 7Z" fill={fill} />
);

export const Cloud = ({ x, y, scale }: { x: number; y: number; scale: number }) => (
  <G transform={`translate(${x} ${y}) scale(${scale})`} fill="#fff">
    <Circle cx={0} cy={0} r={18} /><Circle cx={24} cy={-10} r={24} /><Circle cx={52} cy={0} r={18} /><Rect x={-18} y={0} width={88} height={18} rx={9} />
  </G>
);

const Nest = () => (
  <>
    <Path d="M72 262 C80 346 312 346 320 262 C250 284 142 284 72 262Z" fill="#b8692e" />
    <Path d="M72 262 C80 346 312 346 320 262 C318 300 270 322 196 322 C122 322 80 300 72 262Z" fill="#94501f" />
    <Path d="M92 284 C150 304 240 304 302 282 M100 302 C160 318 236 318 290 300 M70 262 L52 254 M322 262 L342 252 M118 318 C170 330 224 330 276 316" stroke="#e39a55" strokeWidth={5} strokeLinecap="round" fill="none" />
  </>
);

type SceneProps = { height: number; nestY: number; scale: number; sun?: [number, number]; label: string; fill?: boolean; children: ReactNode };

export function Scene({ height, nestY, scale, sun = [304, 84], label, fill = false, children }: SceneProps) {
  return (
    <Svg width="100%" height={fill ? '100%' : undefined} style={fill ? undefined : { aspectRatio: 390 / height }} viewBox={`0 0 390 ${height}`} preserveAspectRatio="xMidYMid slice" accessibilityRole="image" accessibilityLabel={label}>
      <Rect x={-200} y={-400} width={800} height={height + 800} fill="#ff9cc3" />
      <Circle cx={sun[0]} cy={sun[1]} r={58} fill="#ffb4d1" /><Circle cx={sun[0]} cy={sun[1]} r={36} fill="#ffd63d" />
      <Cloud x={-6} y={nestY - 104} scale={0.9} /><Cloud x={330} y={nestY - 116} scale={0.7} />
      <G transform={`translate(0 ${nestY - 262})`}>
        <Path d="M-200 262 H0 C80 206 150 244 210 234 C290 220 330 196 390 226 H600 V1600 H-200Z" fill="#7fdcc0" />
        <Path d="M-200 306 H0 C110 262 250 300 390 270 H600 V1600 H-200Z" fill="#3fc39f" />
      </G>
      <G transform={`translate(196 ${nestY}) scale(${scale}) translate(-196 -262)`}>{children}<Nest /></G>
    </Svg>
  );
}

export function Couple({ mine, theirs, asleep }: { mine: Plume; theirs: Plume; asleep?: boolean }) {
  return <><Bird x={136} y={236} plume={mine} asleep={asleep} /><Bird x={256} y={238} flip plume={theirs} asleep={asleep} /><Heart x={196} y={176} scale={1.7} /></>;
}

export function MailBird({ plume, width }: { plume: Plume; width: number }) {
  return (
    <Svg width={width} height={(width * 104) / 140} viewBox="0 0 140 104">
      <G transform="scale(0.72)">
        <Bird x={100} y={82} plume={plume} />
        <G transform="rotate(8 170 96)"><Rect x={146} y={76} width={46} height={32} rx={5} fill="#fff" /><Path d="M146 79l23 16 23-16" stroke="#e01e63" strokeWidth={3} fill="none" /></G>
      </G>
    </Svg>
  );
}

export function MailFlight({ plume }: { plume: Plume }) {
  return (
    <Svg width="100%" style={{ aspectRatio: 390 / 272 }} viewBox="0 0 390 272" accessibilityRole="image" accessibilityLabel="Un pajarito lleva un sobre">
      <Rect width={390} height={272} fill="#ff9cc3" />
      <Cloud x={24} y={226} scale={1} /><Cloud x={286} y={214} scale={1.1} /><Cloud x={300} y={116} scale={0.6} />
      <Path d="M-10 196C40 226 78 206 96 176" stroke="#ffffff" strokeWidth={5} strokeLinecap="round" strokeDasharray="2 14" fill="none" />
      <G transform="translate(182 150) rotate(-8) scale(1.15)">
        <Bird plume={plume} />
        <G transform="translate(58 -14) rotate(12)"><Rect width={66} height={45} rx={7} fill="#ffffff" /><Path d="M2 5l31 23L64 5" stroke="#e01e63" strokeWidth={4} strokeLinecap="round" fill="none" /></G>
      </G>
    </Svg>
  );
}

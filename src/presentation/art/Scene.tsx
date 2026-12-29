import type { ReactNode } from 'react';
import { Circle, G, Path, Rect, Svg } from 'react-native-svg';
import type { Plume } from '../theme/theme';
import { Bird } from './Bird';
import { useView } from './stage';

export const Heart = ({ x, y, scale, fill = '#e01e63' }: { x: number; y: number; scale: number; fill?: string }) => (
  <Path transform={`translate(${x} ${y}) scale(${scale})`} d="M0 7C-12-1-8-11 0-5 8-11 12-1 0 7Z" fill={fill} />
);

export const Cloud = ({ x, y, scale }: { x: number; y: number; scale: number }) => (
  <G transform={`translate(${x} ${y}) scale(${scale})`} fill="#fff">
    <Circle cx={0} cy={0} r={18} /><Circle cx={24} cy={-10} r={24} /><Circle cx={52} cy={0} r={18} /><Rect x={-18} y={0} width={88} height={18} rx={9} />
  </G>
);

export const Tree = ({ x, y, scale }: { x: number; y: number; scale: number }) => (
  <G transform={`translate(${x} ${y}) scale(${scale})`}>
    <Path d="M0 -20V14" stroke="#94501f" strokeWidth={7} strokeLinecap="round" />
    <Circle cx={0} cy={-38} r={24} fill="#3fc39f" /><Circle cx={-14} cy={-24} r={15} fill="#3fc39f" /><Circle cx={15} cy={-24} r={16} fill="#3fc39f" /><Circle cx={-7} cy={-44} r={8} fill="#7fdcc0" />
  </G>
);

export const Nest = () => (
  <>
    <Path d="M72 262 C80 346 312 346 320 262 C250 284 142 284 72 262Z" fill="#b8692e" />
    <Path d="M72 262 C80 346 312 346 320 262 C318 300 270 322 196 322 C122 322 80 300 72 262Z" fill="#94501f" />
    <Path d="M92 284 C150 304 240 304 302 282 M100 302 C160 318 236 318 290 300 M70 262 L52 254 M322 262 L342 252 M118 318 C170 330 224 330 276 316" stroke="#e39a55" strokeWidth={5} strokeLinecap="round" fill="none" />
  </>
);

const LeftSide = () => (
  <>
    <Cloud x={-330} y={64} scale={1.05} /><Cloud x={-700} y={10} scale={0.8} /><Cloud x={-1060} y={70} scale={1} />
    <Tree x={-196} y={220} scale={1.05} /><Tree x={-238} y={222} scale={0.8} /><Tree x={-520} y={224} scale={1} /><Tree x={-960} y={218} scale={1.1} /><Tree x={-1300} y={208} scale={0.9} />
  </>
);

const RightSide = () => (
  <>
    <Cloud x={640} y={112} scale={0.95} /><Cloud x={980} y={76} scale={0.75} /><Cloud x={1330} y={20} scale={1} />
    <Tree x={566} y={234} scale={0.85} /><Tree x={774} y={200} scale={1.1} /><Tree x={816} y={196} scale={0.8} /><Tree x={1130} y={240} scale={1} /><Tree x={1500} y={222} scale={0.9} />
  </>
);

type SceneProps = { height: number; nestY: number; scale: number; sun?: [number, number]; label: string; fill?: boolean; shift?: number; clear?: boolean; far?: ReactNode; front?: ReactNode; children: ReactNode };

export function Scene({ height, nestY, scale, sun = [304, 84], label, fill = false, shift = 0, clear = false, far, front, children }: SceneProps) {
  const { open, viewBox } = useView(height, shift), full = fill || open, home = `translate(196 ${nestY}) scale(${scale}) translate(-196 -262)`;
  return (
    <Svg width="100%" height={full ? '100%' : undefined} style={full ? undefined : { aspectRatio: 390 / height }} viewBox={viewBox} preserveAspectRatio={open ? 'xMidYMid meet' : 'xMidYMid slice'} accessibilityRole="image" accessibilityLabel={label}>
      <Rect x={-1800} y={-1000} width={4000} height={height + 2000} fill="#ff9cc3" />
      <Circle cx={sun[0]} cy={sun[1]} r={58} fill="#ffb4d1" /><Circle cx={sun[0]} cy={sun[1]} r={36} fill="#ffd63d" />
      {clear ? null : <Cloud x={-6} y={nestY - 104} scale={0.9} />}<Cloud x={330} y={nestY - 116} scale={0.7} />
      {far ? <G transform={home}>{far}</G> : null}
      <G transform={`translate(0 ${nestY - 262})`}>
        {open && !clear ? <LeftSide /> : null}{open ? <RightSide /> : null}
        <Path d="M-1800 236 C-1500 190 -1250 200 -1100 244 S-800 290 -640 240 S-300 180 -160 226 S-40 284 0 262 C80 206 150 244 210 234 C290 220 330 196 390 226 C450 256 520 262 620 226 S860 180 1000 230 S1300 280 1440 232 S1800 200 2200 240 V2200 H-1800Z" fill="#7fdcc0" />
        <Path d="M-1800 300 C-1500 270 -1300 268 -1150 296 S-850 320 -700 290 S-350 256 -200 286 S-60 330 0 306 C110 262 250 300 390 270 C480 251 560 262 660 288 S900 310 1040 280 S1350 256 1500 290 S1900 300 2200 284 V2200 H-1800Z" fill="#3fc39f" />
      </G>
      <G transform={home}>{children}<Nest />{front}</G>
    </Svg>
  );
}

export function Couple({ mine, theirs, asleep, crowned }: { mine: Plume; theirs: Plume; asleep?: boolean; crowned?: boolean }) {
  return <><Bird x={136} y={236} plume={mine} asleep={asleep} crowned={crowned} /><Bird x={256} y={238} flip plume={theirs} asleep={asleep} crowned={crowned} /><Heart x={196} y={176} scale={1.7} /></>;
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
  const { open, viewBox } = useView(272);
  return (
    <Svg width="100%" height={open ? '100%' : undefined} style={open ? undefined : { aspectRatio: 390 / 272 }} viewBox={viewBox} accessibilityRole="image" accessibilityLabel="Un pajarito lleva un sobre">
      <Rect x={-1800} y={-1000} width={4000} height={2300} fill="#ff9cc3" />
      {open ? <><Cloud x={-170} y={104} scale={0.9} /><Cloud x={-420} y={180} scale={1.1} /><Cloud x={110} y={-90} scale={0.8} /><Cloud x={540} y={30} scale={1} /><Cloud x={690} y={210} scale={0.8} /><Cloud x={-60} y={380} scale={0.9} /><Cloud x={420} y={360} scale={1.1} /></> : null}
      <Cloud x={24} y={226} scale={1} /><Cloud x={286} y={214} scale={1.1} /><Cloud x={300} y={116} scale={0.6} />
      <Path d="M-10 196C40 226 78 206 96 176" stroke="#ffffff" strokeWidth={5} strokeLinecap="round" strokeDasharray="2 14" fill="none" />
      <G transform="translate(182 150) rotate(-8) scale(1.15)">
        <Bird plume={plume} />
        <G transform="translate(58 -14) rotate(12)"><Rect width={66} height={45} rx={7} fill="#ffffff" /><Path d="M2 5l31 23L64 5" stroke="#e01e63" strokeWidth={4} strokeLinecap="round" fill="none" /></G>
      </G>
    </Svg>
  );
}

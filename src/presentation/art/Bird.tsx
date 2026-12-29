import { Circle, Ellipse, G, Path, Svg } from 'react-native-svg';
import type { Plume } from '../theme/theme';
import { Crown } from './Crown';

type Props = { x?: number; y?: number; flip?: boolean; plume: Plume; asleep?: boolean; crowned?: boolean };

export function Bird({ x = 0, y = 0, flip = false, plume, asleep = false, crowned = false }: Props) {
  return (
    <G transform={`translate(${x} ${y}) scale(${flip ? -1 : 1} 1)`}>
      <Path d="M-44 14 L-78 2 L-70 24 L-82 38 L-40 36 Z" fill={plume.dark} />
      <Path d="M-6 -58 C-14 -76 2 -80 4 -62 C10 -78 24 -70 12 -54 Z" fill={plume.dark} />
      <Ellipse cx={0} cy={0} rx={54} ry={56} fill={plume.main} />
      <Path d="M-46 28 A54 56 0 0 0 46 28 C24 44 -24 44 -46 28Z" fill={plume.dark} opacity={0.35} />
      <Ellipse cx={16} cy={18} rx={30} ry={30} fill={plume.belly} />
      <Path d="M-40 -6 C-14 -10 -4 14 -18 34 C-36 32 -48 16 -40 -6Z" fill={plume.dark} />
      {asleep ? (
        <Path d="M11 -22 Q22 -8 34 -22" stroke="#2b0a20" strokeWidth={5} strokeLinecap="round" fill="none" />
      ) : (
        <>
          <Circle cx={22} cy={-20} r={10} fill="#fff" />
          <Circle cx={25} cy={-19} r={6} fill="#2b0a20" />
          <Circle cx={27} cy={-22} r={2} fill="#fff" />
        </>
      )}
      <Path d="M44 -16 L68 -6 L45 4 Z" fill="#ff9d1c" />
      <Ellipse cx={34} cy={2} rx={8} ry={5} fill="#ff7aa8" />
      {crowned ? <G transform="translate(4 -52) rotate(5)"><Crown /></G> : null}
    </G>
  );
}

export function BirdIcon({ plume, size, flip, asleep }: { plume: Plume; size: number; flip?: boolean; asleep?: boolean }) {
  return <Svg width={size} height={size} viewBox="-84 -84 168 148"><Bird plume={plume} flip={flip} asleep={asleep} /></Svg>;
}

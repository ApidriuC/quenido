import { Circle, Path, Svg } from 'react-native-svg';
import type { Plume } from '../theme/theme';

export function EggNest({ mine, theirs, width }: { mine: Plume; theirs: Plume; width: number }) {
  return (
    <Svg width={width} height={(width * 50) / 54} viewBox="0 0 54 50">
      <Path d="M18 9C23 9 27 16 27 22S23 31 18 31 9 28 9 22 13 9 18 9Z" fill={mine.belly} /><Path d="M35 6C41 6 45 14 45 21S41 31 35 31 26 28 26 21 29 6 35 6Z" fill={theirs.belly} />
      <Circle cx={16} cy={17} r={2} fill={mine.main} /><Circle cx={21} cy={21} r={2} fill={mine.main} /><Path d="M35.5 15C31.5 11 27.5 16 35.5 21 43.5 16 39.5 11 35.5 15Z" fill="#e01e63" />
      <Path d="M3 25C5 50 49 50 51 25C39 32 15 32 3 25Z" fill="#b8692e" />
      <Path d="M9 33C20 39 34 39 45 33M14 41C22 44 32 44 40 41M3 26L0.5 22M51 26L53.5 21" stroke="#e39a55" strokeWidth={2.6} strokeLinecap="round" fill="none" />
    </Svg>
  );
}

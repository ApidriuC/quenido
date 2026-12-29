import { Path, Svg } from 'react-native-svg';

const FIRE = 'M12.5 1.5C13.5 6.5 20 8.5 20 15a8 8 0 0 1-16 0c0-3.5 1.8-6 3.8-7.5C8 9.5 9 10.8 10.2 11.2 10.2 7.5 10.5 4 12.5 1.5Z', CORE = 'M12 21C6.5 17.5 8.3 12.8 12 15.2 15.7 12.8 17.5 17.5 12 21Z';

export const Flame = ({ size, lit = true, core = true }: { size: number; lit?: boolean; core?: boolean }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" aria-hidden><Path d={FIRE} fill={lit ? '#ff4d2e' : '#f0b9a6'} />{core ? <Path d={CORE} fill={lit ? '#ffe37a' : '#fff'} /> : null}</Svg>
);

export const Moon = ({ size }: { size: number }) => <Svg width={size} height={size} viewBox="0 0 24 24" aria-hidden><Path d="M19.5 14.8A8.5 8.5 0 1 1 10 3.7a6.8 6.8 0 0 0 9.5 11.1z" fill="#fff" /></Svg>;

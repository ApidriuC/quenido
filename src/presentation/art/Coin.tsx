import { Ellipse, G, Path } from 'react-native-svg';

export const COIN = { width: 60, face: 9, rim: 8 };
const EDGE = '#b06400', CENTER = 30, REACH = 28;

// Altura del borde de la moneda en cada punto, siguiendo la curva de la cara.
const curve = (x: number) => COIN.face + COIN.rim * Math.sqrt(1 - ((x - CENTER) / REACH) ** 2);
const band = (from: number, to: number, tall: number) => `M${from} ${curve(from)}V${curve(from) + tall}A28 8 0 0 0 ${to} ${curve(to) + tall}V${curve(to)}A28 8 0 0 1 ${from} ${curve(from)}Z`;
const GROOVES = [21, 26, 31, 36, 41, 46, 51];

export const coinHeight = (tall: number) => COIN.face + COIN.rim + tall + 1;

export function Coin({ tall, crowned = false }: { tall: number; crowned?: boolean }) {
  const groove = Math.max(1, tall * 0.26);
  return (
    <G>
      <Path d={`M2 9V${9 + tall}A28 8 0 0 0 58 ${9 + tall}V9Z`} fill="#ffb92b" />
      <Path d={band(43, 58, tall)} fill="#f0940f" /><Path d={band(9, 15, tall)} fill="#fff0b0" />
      <Path d={GROOVES.map((x) => `M${x} ${curve(x) + groove}V${curve(x) + tall - groove}`).join('')} stroke="#cf7a00" strokeWidth={1.7} strokeLinecap="round" fill="none" />
      <Path d={`M2 9V${9 + tall}A28 8 0 0 0 58 ${9 + tall}V9`} stroke={EDGE} strokeWidth={1.8} strokeLinejoin="round" fill="none" />
      <Ellipse cx={CENTER} cy={9} rx={REACH} ry={8} fill="#ffd34d" stroke={EDGE} strokeWidth={1.8} />
      {crowned ? (
        <>
          <Ellipse cx={CENTER} cy={9} rx={21.5} ry={5.7} fill="#ffe68a" stroke="#eda100" strokeWidth={1.4} />
          <Path transform="translate(30 10.3) scale(0.95 0.46)" d="M0 7C-12-1-8-11 0-5 8-11 12-1 0 7Z" fill="#fff8d6" /><Path transform="translate(30 9.5) scale(0.95 0.46)" d="M0 7C-12-1-8-11 0-5 8-11 12-1 0 7Z" fill="#e01e63" />
          <Path d="M6.5 7.6C9.5 4.6 15 3 21 2.5" stroke="#ffffff" strokeWidth={2} strokeLinecap="round" fill="none" />
        </>
      ) : null}
    </G>
  );
}

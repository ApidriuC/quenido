import { Circle, G, Path } from 'react-native-svg';

export const EGG_BLUE = { shell: '#cfe0ff', spots: '#3f7bff' };
export const EGG_YELLOW = { shell: '#ffe99a', spots: '#ff8a75' };

export function PeekingEgg({ x = 0, y = 0, flip = false, shut = false, look }: { x?: number; y?: number; flip?: boolean; shut?: boolean; look: typeof EGG_BLUE }) {
  return (
    <G transform={`translate(${x} ${y}) scale(${flip ? -1 : 1} 1)`}>
      <Path d="M0 -76C34 -76 56 -28 56 6C56 42 32 62 0 62C-32 62 -56 42 -56 6C-56 -28 -34 -76 0 -76Z" fill={look.shell} />
      <G fill={look.spots}><Circle cx={-16} cy={-50} r={7} /><Circle cx={14} cy={-56} r={5} /><Circle cx={-42} cy={8} r={6} /><Circle cx={30} cy={30} r={8} /></G>
      <Path d="M-36 -16L-25 -30L-12 -21L1 -34L14 -21L27 -30L39 -16L34 9L20 1L6 13L-8 3L-22 12L-33 4Z" fill="#2b0a20" />
      {shut ? <Path d="M-15 -11Q-7 -2 1 -11M9 -11Q17 -2 25 -11" stroke="#fff" strokeWidth={4} strokeLinecap="round" fill="none" /> : (
        <>
          <Circle cx={-7} cy={-9} r={10} fill="#fff" /><Circle cx={17} cy={-9} r={10} fill="#fff" />
          <Circle cx={-3} cy={-8} r={5.5} fill="#2b0a20" /><Circle cx={21} cy={-8} r={5.5} fill="#2b0a20" />
        </>
      )}
    </G>
  );
}

export function BrokenShell({ x, y }: { x: number; y: number }) {
  return (
    <G transform={`translate(${x} ${y})`} fill="#fff6e6">
      <Path d="M-60 6L-44 -6L-28 10L-10 -4L8 12L26 -2L42 12L60 2C62 42 34 64 0 64C-34 64 -62 42 -60 6Z" />
      <Path transform="rotate(-10) translate(2 -4)" d="M-31 -46C-28 -84 24 -86 31 -48L20 -40L8 -50L-4 -40L-17 -50Z" />
    </G>
  );
}

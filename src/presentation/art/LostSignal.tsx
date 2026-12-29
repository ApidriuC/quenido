import { useEffect, useState } from 'react';
import { G, Path } from 'react-native-svg';
import { useStill } from '../components/motion';
import { plumes } from '../theme/theme';
import { Bird } from './Bird';

const ARCS = [28, 50, 72], BEAT = 460, QUIET = 3, X = 196, Y = 150;
const arc = (r: number) => { const side = r * Math.SQRT1_2; return `M${X - side} ${Y - side}A${r} ${r} 0 0 1 ${X + side} ${Y - side}`; };

// Las ondas se prenden una por una, como buscando señal, y se vuelven a apagar.
export function LostSignal() {
  const still = useStill(), [beat, setBeat] = useState(0);
  useEffect(() => {
    if (still) return;
    const timer = setInterval(() => setBeat((n) => (n + 1) % (ARCS.length + QUIET)), BEAT);
    return () => clearInterval(timer);
  }, [still]);
  return (
    <>
      <Bird x={134} y={236} plume={plumes.azul} asleep={beat === ARCS.length + 1} /><Bird x={258} y={238} flip plume={plumes.coral} asleep={beat === ARCS.length + 1} />
      {ARCS.map((r, i) => <Path key={r} d={arc(r)} stroke="#ffffff" strokeWidth={13} strokeLinecap="round" fill="none" opacity={!still && beat > i && beat <= ARCS.length ? 1 : 0.5} />)}
      <G transform={`translate(${X} ${Y}) scale(1.9)`}>
        <Path d="M0 7C-12-1-8-11 0-5L-2-1 2 1Z" fill="#e01e63" transform="translate(-1.4 0) rotate(-7)" /><Path d="M0 7C12-1 8-11 0-5L-2-1 2 1Z" fill="#e01e63" transform="translate(1.4 0) rotate(7)" />
      </G>
    </>
  );
}

import { useEffect, useId, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, View } from 'react-native';
import { Circle, ClipPath, Defs, Ellipse, G, Path, Rect, Svg } from 'react-native-svg';
import type { Accessory } from '../../domain/goals/goals';
import { blend } from '../theme/blend';
import { OUTFITS } from './outfits';

export const EGG_SHAPE = 'M60 40C88 40 104 78 104 104C104 132 84 150 60 150C36 150 16 132 16 104C16 78 32 40 60 40Z';
const CRACK = 'M19 122l13 9 12-9 16 9 16-9 12 9 13-9', WINGS = 'M18 96C0 92-2 112 6 122C16 122 22 114 24 106ZM102 96C120 92 122 112 114 122C104 122 98 114 96 106Z';
const BOTTOM = 150, HEIGHT = 110;
const SPOTS = [[38, 72, 5], [82, 66, 4.5], [60, 80, 3.5], [27, 90, 3.5], [94, 88, 4], [48, 130, 5], [74, 135, 4], [90, 122, 3.5], [30, 120, 3.5]] as const;

function useGlide(value: number) {
  const [shown, setShown] = useState(value), last = useRef(value);
  useEffect(() => {
    if (last.current === value) return;
    const run = new Animated.Value(last.current), id = run.addListener(({ value: now }) => { last.current = now; setShown(now); });
    let live = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((still) => { if (live) Animated.timing(run, { toValue: value, duration: still ? 0 : 650, useNativeDriver: false }).start(); });
    return () => { live = false; run.stopAnimation(); run.removeListener(id); };
  }, [value]);
  return shown;
}

type Props = { accessory: Accessory; color: string; percent: number; width: number; shut?: boolean };
export function GoalEgg({ accessory, color, percent, width, shut = false }: Props) {
  const { layers, cape, line } = OUTFITS[accessory], filled = (HEIGHT * useGlide(Math.min(100, percent))) / 100, born = percent >= 100, shell = `egg${useId().replace(/\W/g, '')}`, pale = blend(color, '#ffffff', 0.55), dark = blend(color, '#451031', 0.22);
  return (
    <View aria-hidden importantForAccessibility="no-hide-descendants"><Svg width={width} height={(width * 168) / 128} viewBox="-4 -4 128 168">
      <Defs><ClipPath id={shell}><Path d={EGG_SHAPE} /></ClipPath></Defs>
      {cape ? <Path d={cape[0]} fill={cape[1]} stroke={cape[2]} strokeWidth={3} /> : null}
      {born ? <Path d={WINGS} fill={color} /> : null}
      <Path d={EGG_SHAPE} fill={pale} />
      <G clipPath={`url(#${shell})`}><Rect x={10} y={BOTTOM - filled} width={100} height={filled + 2} fill={color} />{SPOTS.map(([x, y, size]) => <Circle key={x} cx={x} cy={y} r={size} fill={dark} opacity={0.55} />)}<Path d="M16 118C34 150 88 150 104 112V160H16Z" fill="#451031" opacity={0.1} /></G>
      {percent >= 60 && !born ? <Path d={CRACK} fill="none" stroke="#451031" strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" /> : null}
      {shut ? <Path d="M38 96q6 6 12 0M70 96q6 6 12 0" stroke="#2b0a20" strokeWidth={3} strokeLinecap="round" fill="none" /> : <><Circle cx={44} cy={97} r={5} fill="#2b0a20" /><Circle cx={76} cy={97} r={5} fill="#2b0a20" /></>}
      <Ellipse cx={34} cy={107} rx={7} ry={4} fill="#ff7aa8" /><Ellipse cx={86} cy={107} rx={7} ry={4} fill="#ff7aa8" />
      {born ? <Path d="M53 103H67L60 113Z" fill="#ff9d1c" /> : <Path d="M51 106q9 9 18 0" stroke="#2b0a20" strokeWidth={3} fill="none" strokeLinecap="round" />}
      {layers.map(([d, fill], i) => <Path key={i} d={d} fill={fill} />)}
      {line ? <Path d={line[0]} fill="none" stroke={line[1]} strokeWidth={line[2]} strokeLinecap="round" strokeLinejoin="round" /> : null}
    </Svg></View>
  );
}

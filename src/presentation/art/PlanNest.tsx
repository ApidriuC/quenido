import { StyleSheet, View } from 'react-native';
import { G, Path, Svg } from 'react-native-svg';
import { Glyph } from '../components/ui';
import { EGG_SHAPE } from './GoalEgg';
import { iconOf } from './icons';

export function PlanNest({ icon }: { icon: string }) {
  const { d, tone } = iconOf(icon);
  return (
    <View style={{ width: 96, height: 92 }} aria-hidden>
      <Svg width={96} height={92} viewBox="0 0 120 115">
        <G transform="translate(7 -30) scale(0.88)"><Path d={EGG_SHAPE} fill="#ffe0ec" /></G>
        <Path d="M10 66C14 122 106 122 110 66C84 82 36 82 10 66Z" fill="#b8692e" /><Path d="M12 80C20 122 100 122 108 80C96 104 24 104 12 80Z" fill="#94501f" />
        <Path d="M20 79C44 91 76 91 100 79M24 91C46 102 74 102 96 91M10 67L1 61M110 67L119 60M36 101C50 107 70 107 84 101" stroke="#e39a55" strokeWidth={4} strokeLinecap="round" fill="none" />
        <Path d="M96 62c2-10 12-12 18-10-1 8-8 13-18 10z" fill="#3fc39f" />
      </Svg>
      <View style={styles.icon}><Glyph d={d} size={34} stroke={tone} /></View>
    </View>
  );
}

const styles = StyleSheet.create({ icon: { position: 'absolute', left: 31, top: 20 } });

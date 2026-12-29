import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { color } from '../theme/theme';
import { Text } from './ui';

const BODY = '#4fbf9f', DOOR = color.mint, EDGE = '#a9ead6', DARK = '#2c8f74';
const SNOW = 'M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9M9.5 4.5 12 7l2.5-2.5M9.5 19.5 12 17l2.5 2.5';

const Handle = ({ style }: { style: object }) => <View style={[styles.handle, style]} />;
const Shine = () => <View style={styles.shine} />;

export function Fridge({ about, wide, children }: { about: string; wide: boolean; children: ReactNode }) {
  const seam = wide ? { right: 12, top: 60, bottom: 60 } : { right: 9, bottom: 12, height: 40 }, grip = wide ? { left: 12, top: 60, bottom: 60 } : { right: 9, top: 14, height: 118 };
  return (
    <View style={styles.stand}>
      <View style={[styles.body, wide && { flexDirection: 'row' }]}>
        <View style={[styles.door, wide ? styles.left : styles.freezer]}>
          <Shine />
          <View style={wide ? { gap: 12 } : styles.sign}>
            <Svg width={wide ? 34 : 26} height={wide ? 34 : 26} viewBox="0 0 24 24" fill="none" stroke={color.white} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden><Path d={SNOW} /></Svg>
            <Text size={15} style={wide ? null : { flex: 1 }}>{about}</Text>
            {wide ? <View style={styles.water} aria-hidden><View style={styles.tap} /><View style={styles.glass} /></View> : null}
          </View>
          <Handle style={seam} />
        </View>
        <View style={[styles.door, styles.main, wide ? styles.right : styles.bottom]}>
          <Shine />
          {children}
          <Handle style={grip} />
        </View>
        {wide ? null : <><View style={[styles.hinge, { top: 30 }]} /><View style={[styles.hinge, { bottom: 44 }]} /></>}
      </View>
      <View style={styles.feet} aria-hidden><View style={styles.foot} /><View style={styles.foot} /></View>
    </View>
  );
}

const styles = StyleSheet.create({
  stand: { flexGrow: 1 },
  body: { flexGrow: 1, gap: 6, padding: 6, borderRadius: 32, backgroundColor: BODY, boxShadow: 'inset 0px -5px 0px rgba(44, 143, 116, 0.55), 0px 10px 18px rgba(69, 16, 49, 0.16)' },
  door: { backgroundColor: DOOR, boxShadow: `inset 0px 3px 0px ${EDGE}, inset 0px -3px 0px rgba(44, 143, 116, 0.35)` },
  freezer: { minHeight: 74, justifyContent: 'center', paddingVertical: 14, paddingLeft: 22, paddingRight: 32, borderRadius: 10, borderTopLeftRadius: 26, borderTopRightRadius: 26 },
  left: { width: 190, paddingTop: 34, paddingLeft: 30, paddingRight: 36, borderRadius: 10, borderTopLeftRadius: 26, borderBottomLeftRadius: 26 },
  main: { flexGrow: 1, minHeight: 220, flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingTop: 30, paddingBottom: 26 },
  bottom: { paddingLeft: 15, paddingRight: 27, borderRadius: 10, borderBottomLeftRadius: 26, borderBottomRightRadius: 26 },
  right: { flexBasis: 0, gap: 14, paddingLeft: 40, paddingRight: 28, borderRadius: 10, borderTopRightRadius: 26, borderBottomRightRadius: 26 },
  sign: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  water: { alignItems: 'center', width: 92, height: 112, marginTop: 10, paddingTop: 12, borderRadius: 18, backgroundColor: DARK, boxShadow: `inset 0px 5px 0px rgba(69, 16, 49, 0.22), 0px 2px 0px ${EDGE}` },
  tap: { width: 30, height: 12, borderBottomLeftRadius: 6, borderBottomRightRadius: 6, backgroundColor: color.white },
  glass: { position: 'absolute', bottom: 12, width: 34, height: 42, borderRadius: 5, borderBottomLeftRadius: 10, borderBottomRightRadius: 10, borderTopWidth: 14, borderTopColor: 'rgba(255, 255, 255, 0.45)', backgroundColor: '#9fdcff' },
  shine: { position: 'absolute', left: 5, top: 16, width: 4, height: 42, borderRadius: 3, backgroundColor: 'rgba(255, 255, 255, 0.6)' },
  handle: { position: 'absolute', width: 9, borderRadius: 5, backgroundColor: color.white, boxShadow: '2px 3px 0px rgba(44, 143, 116, 0.6)' },
  hinge: { position: 'absolute', left: -4, width: 8, height: 20, borderRadius: 3, backgroundColor: DARK },
  feet: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 34 },
  foot: { width: 34, height: 9, borderBottomLeftRadius: 6, borderBottomRightRadius: 6, backgroundColor: DARK },
});

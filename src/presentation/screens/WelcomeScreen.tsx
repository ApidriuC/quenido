import { useRouter } from 'expo-router';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Scene } from '../art/Scene';
import { Stage } from '../art/stage';
import { WakingEggs } from '../art/WakingEggs';
import { Button, Text, TextButton } from '../components/ui';
import { useSize } from '../components/useSize';
import { useSession } from '../session/SessionProvider';

export function WelcomeScreen() {
  const router = useRouter(), { practice } = useSession().services, { top, bottom } = useSafeAreaInsets(), { width, height } = useWindowDimensions(), size = useSize(), beside = size !== 'phone' && width > height, tablet = size === 'tablet' && !beside, tall = beside ? 640 : 844;
  const actions = (
    <>
      <Button label="Crear mi cuenta" height={58} onPress={() => router.push('/register')} />
      <Button label="Ya tengo cuenta" look="white" height={58} onPress={() => router.push('/sign-in')} />
      {practice ? <TextButton label="Ver la app con un ejemplo" onPress={() => void practice.example()} /> : null}
    </>
  );
  return (
    <View style={{ flex: 1 }}>
      <View style={StyleSheet.absoluteFill}>
        <Stage.Provider value={size === 'phone' ? null : 0}><Scene height={tall} nestY={beside ? 380 : 476} scale={1.3} sun={[334, beside ? 84 : 42]} shift={beside ? (width * 0.2 * tall) / height : 0} clear={beside} fill label="Dos huevitos se miran desde su nido">
          <WakingEggs />
        </Scene></Stage.Provider>
      </View>
      <View style={beside ? [styles.side, { marginLeft: width * 0.07 }] : [{ paddingTop: Math.max(top, 40) + 36, paddingHorizontal: 24 }, tablet && styles.center]}>
        <Text weight="bold" size={beside ? Math.min(88, height * 0.16) : Math.min(74, Math.round(width * 0.18))} accessibilityRole="header" adjustsFontSizeToFit numberOfLines={1}>Quenido</Text>
        <Text weight="medium" size={21} style={[{ marginTop: 8, maxWidth: beside ? 340 : 300 }, tablet && { textAlign: 'center' }]}>La plata, las fechas y los planes de los dos, en un solo nido.</Text>
        {beside ? <View style={{ gap: 12, marginTop: 32 }}>{actions}</View> : null}
      </View>
      {beside ? null : <View style={[styles.actions, { bottom: bottom + 24 }]}><View style={[{ gap: 12 }, tablet && styles.short]}>{actions}</View></View>}
    </View>
  );
}

const styles = StyleSheet.create({
  side: { flexGrow: 1, width: 380, justifyContent: 'center' },
  center: { alignItems: 'center' },
  actions: { position: 'absolute', left: 16, right: 16 },
  short: { width: '100%', maxWidth: 420, alignSelf: 'center' },
});

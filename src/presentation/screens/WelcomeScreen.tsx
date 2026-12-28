import { useRouter } from 'expo-router';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EGG_BLUE, EGG_YELLOW, PeekingEgg } from '../art/Egg';
import { Scene } from '../art/Scene';
import { Button, Text, TextButton } from '../components/ui';
import { useSession } from '../session/SessionProvider';

export function WelcomeScreen() {
  const router = useRouter(), { practice } = useSession().services, { top, bottom } = useSafeAreaInsets(), { width } = useWindowDimensions();
  return (
    <View style={{ flex: 1 }}>
      <View style={StyleSheet.absoluteFill}>
        <Scene height={844} nestY={476} scale={1.3} sun={[334, 42]} fill label="Dos huevitos se miran desde su nido">
          <PeekingEgg x={138} y={236} look={EGG_BLUE} /><PeekingEgg x={254} y={238} flip look={EGG_YELLOW} />
        </Scene>
      </View>
      <View style={{ paddingTop: Math.max(top, 40) + 36, paddingHorizontal: 24 }}>
        <Text weight="bold" size={Math.min(74, Math.round(width * 0.18))} accessibilityRole="header" adjustsFontSizeToFit numberOfLines={1}>Quenido</Text>
        <Text weight="medium" size={21} style={{ marginTop: 8, maxWidth: 300 }}>La plata, las fechas y los planes de los dos, en un solo nido.</Text>
      </View>
      <View style={[styles.actions, { bottom: bottom + 24 }]}>
        <Button label="Crear mi cuenta" height={58} onPress={() => router.push('/register')} />
        <Button label="Ya tengo cuenta" look="white" height={58} onPress={() => router.push('/sign-in')} />
        {practice ? <TextButton label="Ver la app con un ejemplo" onPress={() => void practice.example()} /> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({ actions: { position: 'absolute', left: 16, right: 16, gap: 12 } });

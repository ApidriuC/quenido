import { Fredoka_400Regular } from '@expo-google-fonts/fredoka/400Regular';
import { Fredoka_500Medium } from '@expo-google-fonts/fredoka/500Medium';
import { Fredoka_600SemiBold } from '@expo-google-fonts/fredoka/600SemiBold';
import { Fredoka_700Bold } from '@expo-google-fonts/fredoka/700Bold';
import { isRunningInExpoGo } from 'expo';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { createServices } from '../composition/services';
import { ArchiveProvider } from '../presentation/session/ArchiveProvider';
import { Cheer, CheerProvider } from '../presentation/session/CheerProvider';
import { PrivacyCover } from '../presentation/session/PrivacyCover';
import { ReminderProvider } from '../presentation/session/ReminderProvider';
import { SessionProvider, useSession, type Phase } from '../presentation/session/SessionProvider';
import { useNewestVersion } from '../presentation/session/useNewestVersion';
import { color } from '../presentation/theme/theme';

void SplashScreen.preventAutoHideAsync();
if (!isRunningInExpoGo()) SplashScreen.setOptions({ fade: true, duration: 350 });

const SCREENS: Record<Exclude<Phase, 'broken'>, string[]> = {
  starting: ['index'],
  guest: ['welcome', 'register', 'verify', 'sign-in', 'forgot'],
  recovering: ['new-password'],
  consenting: ['consent'],
  hatching: ['bird', 'partner', 'ready'],
  home: ['(tabs)', 'profile', 'edit-profile', 'movement', 'payment', 'bill', 'bills', 'history', 'split', 'event', 'anniversary', 'goal', 'contribution', 'note'],
};
const SHEETS = ['movement', 'payment', 'bill', 'bills', 'history', 'split', 'event', 'anniversary', 'goal', 'contribution', 'note'];

const LANDINGS = Object.values(SCREENS).map(([first]) => first);
const optionsOf = (screen: string) => (SHEETS.includes(screen) ? { presentation: 'modal' as const } : LANDINGS.includes(screen) ? { animation: 'fade' as const } : undefined);

function Routes() {
  const { phase, flow } = useSession(), stage = phase === 'broken' ? 'starting' : phase;
  const landing = stage === 'guest' && flow?.purpose === 'renewed' ? 'sign-in' : stage === 'hatching' && flow?.purpose === 'linked' ? 'ready' : SCREENS[stage][0];
  useNewestVersion();
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.pink } }}>
      {Object.entries(SCREENS).map(([name, screens]) => (
        <Stack.Protected key={name} guard={name === stage} redirectTo={landing}>{screens.map((screen) => <Stack.Screen key={screen} name={screen} options={optionsOf(screen)} />)}</Stack.Protected>
      ))}
      <Stack.Screen name="privacy" />
    </Stack>
  );
}

export default function RootLayout() {
  const [services] = useState(createServices), [ready, failed] = useFonts({ Fredoka_400Regular, Fredoka_500Medium, Fredoka_600SemiBold, Fredoka_700Bold });
  useEffect(() => { if (ready || failed) SplashScreen.hide(); }, [ready, failed]);
  if (!ready && !failed) return null;
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <SessionProvider services={services}><ArchiveProvider><ReminderProvider><CheerProvider><Routes /><Cheer /><PrivacyCover /></CheerProvider></ReminderProvider></ArchiveProvider></SessionProvider>
    </SafeAreaProvider>
  );
}

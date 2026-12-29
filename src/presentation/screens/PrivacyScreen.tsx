import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BACK, Card, RoundButton, Text } from '../components/ui';
import { privacySections } from '../copy/privacy';
import { useSession } from '../session/SessionProvider';
import { color } from '../theme/theme';

export function PrivacyScreen() {
  const router = useRouter(), { owner } = useSession().services, { top, bottom } = useSafeAreaInsets();
  return (
    <ScrollView style={{ flex: 1, backgroundColor: color.pink }} contentContainerStyle={[styles.sheet, { paddingTop: Math.max(top, 20) + 8, paddingBottom: bottom + 32 }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <RoundButton label="Volver" d={BACK} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
        <Text weight="bold" size={30} accessibilityRole="header">Privacidad</Text>
      </View>
      {privacySections(owner).map(({ title, lines }) => (
        <Card key={title} style={{ gap: 8 }}>
          <Text weight="bold" size={20} accessibilityRole="header">{title}</Text>
          {lines.map((line) => <Text key={line} selectable>{line}</Text>)}
        </Card>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({ sheet: { width: '100%', maxWidth: 760, alignSelf: 'center', padding: 16, gap: 12 } });

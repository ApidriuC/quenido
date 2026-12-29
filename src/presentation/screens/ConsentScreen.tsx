import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { checkConsent } from '../../domain/account/privacy';
import { Couple } from '../art/Couple';
import { Scene } from '../art/Scene';
import { DeleteAccount } from '../components/DeleteAccount';
import { Check } from '../components/fields';
import { FormScreen } from '../components/layout';
import { Button, Card, ErrorText, Text, TextButton, Title } from '../components/ui';
import { consentText, privacySummary } from '../copy/privacy';
import { useNest, useSession } from '../session/SessionProvider';
import { useAction } from '../session/useAction';
import { color, plumes } from '../theme/theme';

export function ConsentScreen() {
  const router = useRouter(), { services, refresh } = useSession(), { me, partner } = useNest(), [accepted, setAccepted] = useState(false), action = useAction(() => checkConsent(accepted));
  const save = () => action.run(async () => { const saved = await services.nest.acceptPrivacy(accepted); return saved.ok ? refresh() : saved; });
  return (
    <FormScreen form={action} art={<Scene height={240} nestY={186} scale={0.9} sun={[304, 50]} label="Los pajaritos en su nido"><Couple alive mine={plumes[me.bird.color]} theirs={plumes[partner?.bird.color ?? 'gris']} /></Scene>}>
      <Title note="Cuidamos lo que guardas aquí. Léelo y nos das tu permiso para seguir.">Tus datos, claros</Title>
      <Card style={{ gap: 12 }}>
        {privacySummary.map((line) => <View key={line} style={styles.line}><View style={styles.dot} /><Text style={{ flex: 1 }}>{line}</Text></View>)}
      </Card>
      <TextButton label="Leer la política completa" onPress={() => router.push('/privacy')} />
      <Check name="privacy" value={accepted} onChange={setAccepted}>{consentText}</Check>
      <ErrorText>{action.error}</ErrorText>
      <Button label="Aceptar y seguir" busy={action.busy} onPress={save} />
      <Button label="Cerrar sesión" look="white" height={48} onPress={() => void services.account.signOut()} />
      <DeleteAccount />
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', gap: 10 },
  dot: { width: 10, height: 13, marginTop: 5, borderTopLeftRadius: 5, borderTopRightRadius: 5, borderBottomLeftRadius: 4, borderBottomRightRadius: 4, backgroundColor: color.yellow },
});

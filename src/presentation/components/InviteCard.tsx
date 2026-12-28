import { useEffect, useState } from 'react';
import { Share, StyleSheet, View } from 'react-native';
import { checkInvite } from '../../domain/nest/nest';
import { useSession } from '../session/SessionProvider';
import { useAction } from '../session/useAction';
import { color } from '../theme/theme';
import { Field } from './fields';
import { FormFields } from './form';
import { Button, ErrorText, Text } from './ui';

const LOOK_EVERY = 15_000;

export function InviteCard({ back }: { back: string }) {
  const { services, invite, setInvite, refresh } = useSession(), mine = useAction(), [code, setCode] = useState(''), theirs = useAction(() => checkInvite(code));

  useEffect(() => {
    if (!invite) return;
    const timer = setInterval(() => void refresh(), LOOK_EVERY);
    return () => clearInterval(timer);
  }, [invite, refresh]);

  const share = () => void Share.share({ message: `Ven a nuestro nido en Quenido. Escribe este código en la app: ${invite?.code}` }).catch(() => undefined);
  const join = () => theirs.run(async () => { const joined = await services.nest.join(code); return joined.ok ? refresh() : joined; });
  return (
    <View style={{ gap: 12 }}>
      <View style={[styles.box, { backgroundColor: back }]}>
        <Text weight="semibold" size={15}>Mi código</Text>
        {invite ? (
          <>
            <Text weight="bold" size={26} selectable style={{ marginVertical: 6, letterSpacing: 1 }}>{invite.code}</Text>
            <Text size={15} style={{ marginBottom: 10 }}>Sirve una sola vez y vence en 24 horas. Compártelo solo con tu pareja.</Text>
            <Button label="Compartir" height={48} onPress={share} />
          </>
        ) : (
          <>
            <Text size={15} style={{ marginTop: 4, marginBottom: 10 }}>Créalo cuando tu pareja vaya a unirse. Si ya tenías uno, deja de servir.</Text>
            <Button label="Crear mi código" height={48} busy={mine.busy} onPress={() => mine.run(() => services.nest.createInvite(), setInvite)} />
          </>
        )}
        {mine.error ? <View style={{ marginTop: 8 }}><ErrorText>{mine.error}</ErrorText></View> : null}
      </View>
      <FormFields form={theirs}><Field label="El código de mi pareja" name="invite" placeholder="NIDO-0000-0000" autoCapitalize="characters" autoCorrect={false} autoComplete="off" maxLength={20} value={code} onChangeText={setCode} onSubmitEditing={join} style={{ backgroundColor: back, borderColor: back }} /></FormFields>
      <ErrorText>{theirs.error}</ErrorText>
      <Button label="Enlazar" look="white" height={48} busy={theirs.busy} onPress={join} style={{ borderWidth: 2, borderColor: color.ink }} />
      {services.practice ? <Text size={15} weight="semibold" style={{ textAlign: 'center' }}>Modo de práctica: usa {services.practice.invite}.</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({ box: { padding: 16, borderRadius: 24 } });

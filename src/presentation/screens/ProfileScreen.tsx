import { useIsFocused, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { formatPhone } from '../../domain/account/credentials';
import { ageOn, birthText, today } from '../../domain/calendar/dates';
import { formatMoney } from '../../domain/money/money';
import { LiveBird } from '../art/Lively';
import { Portrait } from '../art/Meadow';
import { Confirm } from '../components/Confirm';
import { DeleteAccount } from '../components/DeleteAccount';
import { InviteCard } from '../components/InviteCard';
import { Columns } from '../components/layout';
import { Unfold } from '../components/motion';
import { ReminderCard } from '../components/ReminderCards';
import { SoundCard } from '../components/SoundCard';
import { FormScroll } from '../components/form';
import { BACK, Button, Card, RoundButton, Text, TextButton } from '../components/ui';
import { useSize } from '../components/useSize';
import { useNest, useSession } from '../session/SessionProvider';
import { useAction } from '../session/useAction';
import { useWelcomePartner } from '../session/useWelcomePartner';
import { color, plumes } from '../theme/theme';

const Fact = ({ label, value }: { label: string; value: string }) => (
  <View style={styles.fact}><Text size={15} tone={color.soft}>{label}</Text><Text weight="medium" style={{ flexShrink: 1, textAlign: 'right' }}>{value}</Text></View>
);

export function ProfileScreen() {
  const router = useRouter(), focused = useIsFocused(), { services, email, refresh } = useSession(), { me, partner, profile } = useNest(), { top, bottom } = useSafeAreaInsets(), size = useSize();
  const [asking, setAsking] = useState(false), leaving = useAction(), plume = plumes[me.bird.color];
  useWelcomePartner();
  const leave = () => leaving.run(async () => { const left = await services.nest.leave(); return left.ok ? refresh() : left; }, () => setAsking(false));
  const mine = (
    <>
      <Card style={styles.bird}>
        <Portrait plume={plume} label={`${me.bird.name} en su paisaje`} alive={focused} />
        <View style={styles.name}>
          <Text weight="bold" size={30} style={{ maxWidth: '100%' }}>{me.bird.name}</Text>
          <Button label="Personalizar" height={46} onPress={() => router.push('/edit-profile')} />
        </View>
      </Card>
      <Card>
        <Text weight="bold" size={20} accessibilityRole="header">Mis datos</Text>
        <Fact label="Nombre" value={profile.fullName} /><Fact label="Correo" value={email} /><Fact label="Celular" value={profile.phone ? formatPhone(profile.phone) : 'Sin poner'} />
        <Fact label="Edad" value={profile.birthDate ? `${ageOn(profile.birthDate, today())} años` : 'Sin poner'} /><Fact label="Cumpleaños" value={profile.birthDate ? birthText(profile.birthDate) : 'Sin poner'} />
        <Fact label="Ingreso mensual" value={me.income ? formatMoney(me.income) : 'Sin poner'} /><Fact label="Me pagan" value={profile.paydays.length ? `El ${profile.paydays.join(' y el ')} de cada mes` : 'Sin poner'} />
      </Card>
    </>
  );
  const rest = (
    <>
      {partner ? (
        <Card>
          <Text weight="bold" size={20} accessibilityRole="header">Mi pareja</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8 }}>
            <LiveBird plume={plume} size={58} alive={focused} /><LiveBird plume={plumes[partner.bird.color]} size={58} flip late={0.1} alive={focused} />
            <View style={{ flex: 1 }}><Text weight="semibold" size={17}>{me.bird.name} y {partner.bird.name}</Text><Text size={15} tone={color.soft}>Comparten este nido</Text></View>
          </View>
          <Unfold open={asking}><Confirm question="Dejarán de compartir la cuenta, las fechas y las noticas, y se borra el aniversario. ¿Seguro?" yes="Sí, desenlazar" no="Seguir juntos" busy={leaving.busy} error={leaving.error} onYes={leave} onNo={() => setAsking(false)} /></Unfold>
          <Unfold open={!asking}><Button label="Desenlazar" look="ghost" height={46} style={{ marginTop: 12 }} onPress={() => setAsking(true)} /></Unfold>
        </Card>
      ) : (
        <Card><Text weight="bold" size={20} accessibilityRole="header">Invita a tu pareja al nido</Text><Text size={15} style={{ marginTop: 4, marginBottom: 10 }}>Comparte tu código o escribe el suyo.</Text><InviteCard back={color.blush} /></Card>
      )}
      <ReminderCard />
      <SoundCard />
      <Button label="Cerrar sesión" look="white" height={48} onPress={() => void services.account.signOut()} />
      <TextButton label="Privacidad" onPress={() => router.push('/privacy')} />
      <DeleteAccount />
    </>
  );
  return (
    <FormScroll style={{ flex: 1, backgroundColor: color.pink }} contentContainerStyle={{ padding: 16, paddingTop: Math.max(top, 20) + 8, paddingBottom: bottom + 32 }}><View style={[styles.column, size !== 'phone' && { maxWidth: size === 'desk' ? 1000 : 640 }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><RoundButton label="Volver al inicio" d={BACK} onPress={() => router.back()} /><Text weight="bold" size={30} accessibilityRole="header">Mi perfil</Text></View>
      {size === 'desk' ? <Columns left={mine} right={rest} /> : <>{mine}{rest}</>}
    </View></FormScroll>
  );
}

const styles = StyleSheet.create({
  column: { width: '100%', alignSelf: 'center', gap: 12 },
  bird: { padding: 0, overflow: 'hidden' },
  name: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingVertical: 14, paddingLeft: 20, paddingRight: 14 },
  fact: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16, minHeight: 40 },
});

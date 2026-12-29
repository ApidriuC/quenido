import { useIsFocused, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { cleanPhone, formatPhone } from '../../domain/account/credentials';
import { checkProfile, payEach, twicePaid } from '../../domain/nest/nest';
import { formatMoney, parseMoney } from '../../domain/money/money';
import { LiveBird, NestBird } from '../art/Lively';
import { Scene } from '../art/Scene';
import { BirthField, DayField } from '../components/calendar';
import { ColorPicker, Field } from '../components/fields';
import { FormScreen } from '../components/layout';
import { Pop } from '../components/motion';
import { Button, ErrorText, Label, Segment, Title, Text } from '../components/ui';
import { useNest, useSession } from '../session/SessionProvider';
import { useAction } from '../session/useAction';
import { color, plumes } from '../theme/theme';

export function EditProfileScreen() {
  const router = useRouter(), focused = useIsFocused(), { services, userId, date, refresh } = useSession(), { me, profile } = useNest();
  const [form, setForm] = useState({ fullName: profile.fullName, birdName: me.bird.name, birdColor: me.bird.color, phone: profile.phone ?? '', birthDate: profile.birthDate ?? '', income: me.income, paydays: profile.paydays });
  const action = useAction(() => checkProfile(form, date)), { busy, error, run } = action;
  const change = (part: Partial<typeof form>) => setForm((old) => ({ ...old, ...part }));
  const [first, second] = form.paydays, twice = form.paydays.length > 1, [other, setOther] = useState<number[]>([]);
  const swap = () => { setOther(form.paydays); change({ paydays: other.length ? other : twice ? form.paydays.slice(-1) : twicePaid(form.paydays) }); };
  const submit = () => run(async () => { const saved = await services.nest.saveProfile(userId, form); return saved.ok ? refresh() : saved; }, () => router.back());
  return (
    <FormScreen form={action} onBack={() => router.back()} gap={12} aside={
      <Scene height={420} nestY={290} scale={1.1} sun={[320, 70]} label={`${me.bird.name} en su nido`}><NestBird x={195} y={236} plume={plumes[form.birdColor]} alive={focused} /></Scene>
    }>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><Title>Mis datos</Title><Pop at={form.birdColor}><LiveBird plume={plumes[form.birdColor]} size={88} alive={focused} /></Pop></View>
      <ColorPicker value={form.birdColor} onPick={(birdColor) => change({ birdColor })} />
      <Field label="Nombre de mi pajarito" name="birdName" value={form.birdName} onChangeText={(birdName) => change({ birdName })} maxLength={24} autoComplete="off" />
      <Field label="Nombre" name="fullName" value={form.fullName} onChangeText={(fullName) => change({ fullName })} maxLength={60} autoComplete="name" />
      <Field label="Celular" name="phone" placeholder="300 000 0000" keyboardType="phone-pad" value={formatPhone(form.phone)} onChangeText={(phone) => change({ phone: cleanPhone(phone) })} maxLength={16} />
      <BirthField now={date} value={form.birthDate} onChange={(birthDate) => change({ birthDate })} />
      <Text size={15} tone={color.soft} style={{ marginHorizontal: 4, marginTop: -4 }}>Tu pareja verá el día y el mes, no el año.</Text>
      <Field label="Ingreso mensual" placeholder="$0" keyboardType="number-pad" value={form.income ? formatMoney(form.income) : ''} onChangeText={(text) => change({ income: parseMoney(text) })} maxLength={14} />
      <View><Label>Me pagan</Label><Segment options={[['once', 'Una vez al mes'], ['twice', 'Por quincenas']]} value={twice ? 'twice' : 'once'} onPick={(way) => { if ((way === 'twice') !== twice) swap(); }} /></View>
      {twice ? (
        <>
          <DayField label="Primera quincena" value={first ?? null} onChange={(day) => change({ paydays: [day, second!] })} />
          <DayField label="Segunda quincena" name="secondPayday" value={second ?? null} onChange={(day) => change({ paydays: [first!, day] })} />
          {form.income ? <Text size={15} tone={color.soft} style={{ marginHorizontal: 4, marginTop: -4 }}>{`Te entran ${formatMoney(payEach(form.income, form.paydays))} en cada una.`}</Text> : null}
        </>
      ) : <DayField label="Día de pago" value={first ?? null} onChange={(day) => change({ paydays: [day] })} />}
      <ErrorText>{error}</ErrorText>
      <Button label="Guardar" busy={busy} onPress={submit} />
    </FormScreen>
  );
}

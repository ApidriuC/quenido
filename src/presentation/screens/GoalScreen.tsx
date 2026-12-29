import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { ACCESSORIES, checkGoal, goalPercent, monthsLeft, type Goal, type GoalDraft } from '../../domain/goals/goals';
import { GoalEgg } from '../art/GoalEgg';
import { OUTFITS } from '../art/outfits';
import { Field, Swatches } from '../components/fields';
import { Sheet } from '../components/layout';
import { Pop } from '../components/motion';
import { AmountField, NARROW } from '../components/money';
import { Label, Text } from '../components/ui';
import { GOAL_COLOR_NAMES } from '../copy/swatches';
import { useCheer } from '../session/CheerProvider';
import { useHome, useSession } from '../session/SessionProvider';
import { useAction } from '../session/useAction';
import { useSaving } from '../session/useSaving';
import { color } from '../theme/theme';

const SAMPLE = 45;

export function GoalScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>(), { goals } = useHome(), [old] = useState(() => goals.find((goal) => goal.id === id) ?? null);
  if (id && !old) return <Sheet title="Huevito"><Text>Eso ya no está. Quizás tu pareja lo quitó.</Text></Sheet>;
  return <GoalForm old={old} />;
}

function GoalForm({ old }: { old: Goal | null }) {
  const router = useRouter(), { services: { goals } } = useSession(), saveAndLook = useSaving(), cheer = useCheer(), [id] = useState(() => old?.id ?? goals.newId()), columns = useWindowDimensions().width < NARROW ? 3 : 4;
  const [draft, setDraft] = useState<GoalDraft>(() => old ?? { name: '', target: 0, saved: 0, monthly: 0, accessory: 'nada', color: '#ffd63d' });
  const change = (part: Partial<GoalDraft>) => setDraft((now) => ({ ...now, ...part })), form = useAction(() => checkGoal(draft)), months = draft.monthly <= draft.target ? monthsLeft(draft) : null, finish = (text: string) => () => { cheer(text); router.back(); };
  const save = () => form.run(() => saveAndLook(() => goals.save(id, draft, old)), finish('¡Huevito guardado!'));
  const drop = () => form.run(() => saveAndLook(() => goals.remove(id), { gone: [id] }), finish('Listo, lo quitamos'));
  return (
    <Sheet title={old ? 'Personalizar huevito' : 'Nuevo huevito'} form={form} save="Guardar" onSave={() => void save()} drop={old ? 'Quitar' : undefined} onDrop={() => void drop()}>
      <View style={styles.top}>
        <View style={styles.preview}><Pop at={`${draft.color} ${draft.accessory}`}><GoalEgg accessory={draft.accessory} color={draft.color} percent={goalPercent(draft)} width={columns === 3 ? 96 : 116} /></Pop></View>
        <View style={{ flex: 1, gap: 10 }}>
          <Field label="Nombre" name="name" placeholder="Ej.: carro nuevo" autoComplete="off" maxLength={60} value={draft.name} onChangeText={(name) => change({ name })} />
          <AmountField label="Meta" name="target" value={draft.target} onChange={(target) => change({ target })} />
          <AmountField label="Ya tenemos" name="saved" value={draft.saved} onChange={(saved) => change({ saved })} />
        </View>
      </View>
      <Text size={15} tone={color.soft} style={{ marginHorizontal: 4 }}>{old ? 'Cambiar «Ya tenemos» no mueve plata de ninguna cuenta. Para eso toquen «Poner plata».' : 'Lo que ya tenían guardado no se descuenta de ninguna cuenta.'}</Text>
      <View>
        <AmountField label="Cuota al mes, si quieren" name="monthly" value={draft.monthly} onChange={(monthly) => change({ monthly })} />
        <Text size={15} tone={color.soft} style={{ marginTop: 6, marginHorizontal: 4 }}>{months ? `Con esa cuota nace en ${months === 1 ? 'un mes' : `${months} meses`}.` : 'Se la sugerimos cada vez que vayan a poner plata.'}</Text>
      </View>
      <View><Label>Color</Label><Swatches options={GOAL_COLOR_NAMES} value={draft.color} onPick={(next) => change({ color: next })} /></View>
      <View>
        <Label>Accesorio</Label>
        <View style={styles.grid}>
          {ACCESSORIES.map((accessory) => {
            const on = draft.accessory === accessory, { label } = OUTFITS[accessory];
            return (
              <View key={accessory} style={{ width: `${100 / columns}%`, padding: 4 }}>
                <Pressable accessibilityRole="button" accessibilityLabel={label} aria-pressed={on} onPress={() => change({ accessory })} style={[styles.option, on && { borderColor: color.blue }]}>
                  <GoalEgg accessory={accessory} color={draft.color} percent={SAMPLE} width={50} /><Text size={13} style={{ textAlign: 'center', lineHeight: 15 }} maxFontSizeMultiplier={1.1}>{label}</Text>
                </Pressable>
              </View>
            );
          })}
        </View>
      </View>
      {old?.saved ? <Text size={15} tone={color.soft} style={{ marginHorizontal: 4 }}>Si lo quitan, lo aportado no vuelve solo. Para devolverlo, quiten antes los aportes en el historial.</Text> : null}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  preview: { paddingVertical: 10, paddingHorizontal: 12, borderRadius: 28, backgroundColor: color.white },
  grid: { flexDirection: 'row', flexWrap: 'wrap', margin: -4 },
  option: { flex: 1, minHeight: 108, alignItems: 'center', justifyContent: 'center', gap: 4, paddingTop: 8, paddingBottom: 6, borderWidth: 3, borderColor: color.white, borderRadius: 20, backgroundColor: color.white },
});

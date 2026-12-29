import { Stack } from 'expo-router';
import { color } from '../theme/theme';

const CLEAR = { contentStyle: { backgroundColor: 'transparent' } };

export const Screens = Stack;
export const useLooks = (phone: boolean) => ({
  every: { headerShown: false, contentStyle: { backgroundColor: color.pink } },
  landing: { animation: 'fade' as const },
  page: {},
  sheet: phone ? { presentation: 'modal' as const } : { presentation: 'transparentModal' as const, animation: 'fade' as const, ...CLEAR },
  story: { presentation: 'transparentModal' as const, animation: phone ? ('slide_from_bottom' as const) : ('fade' as const), ...CLEAR },
});

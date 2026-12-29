import { Stack, type StackCardStyleInterpolator, type StackNavigationOptions } from 'expo-router/js-stack';
import { Animated, Easing } from 'react-native';
import { color } from '../theme/theme';
import { useStill } from './motion';

const OPEN = 380, CLOSE = 280, VANISH = 220, SHADE = 0.4, ASIDE = 0.24, NUDGE = 26, ROUND = 30;

// Al volver con el gesto del borde, el navegador ya movió la pantalla: repetir la animación la mostraría dos veces.
let swiped = false;
if (typeof window !== 'undefined') window.addEventListener('popstate', ({ hasUAVisualTransition }) => {
  if (!hasUAVisualTransition) return;
  swiped = true;
  setTimeout(() => { swiped = false; }, 300);
}, true);

const pace = (duration: number, easing: (at: number) => number) => ({ animation: 'timing' as const, config: { get duration() { return swiped ? 0 : duration; }, easing } });
const transitionSpec = { open: pace(OPEN, Easing.bezier(0.22, 1, 0.36, 1)), close: pace(CLOSE, Easing.bezier(0.45, 0, 0.55, 1)) }, soft = { ...transitionSpec, close: pace(VANISH, Easing.out(Easing.quad)) };
const from = (progress: Animated.AnimatedInterpolation<number>, start: number, end = 0) => progress.interpolate({ inputRange: [0, 1], outputRange: [start, end], extrapolate: 'clamp' });

const fade: StackCardStyleInterpolator = ({ current: { progress } }) => ({ cardStyle: { opacity: progress } });
const float: StackCardStyleInterpolator = ({ current: { progress } }) => ({ cardStyle: { opacity: progress.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0, 1, 1], extrapolate: 'clamp' }) } });
const rise: StackCardStyleInterpolator = ({ current: { progress }, layouts: { screen } }) => {
  const corner = progress.interpolate({ inputRange: [0, 0.96, 1], outputRange: [ROUND, ROUND, 0], extrapolate: 'clamp' });
  return { cardStyle: { overflow: 'hidden', borderTopLeftRadius: corner, borderTopRightRadius: corner, transform: [{ translateY: from(progress, screen.height) }] }, overlayStyle: { opacity: from(progress, 0, SHADE) } };
};
const push: StackCardStyleInterpolator = ({ current: { progress }, next, layouts: { screen } }) => ({
  cardStyle: { transform: [{ translateX: from(progress, screen.width) }, { translateX: next ? from(next.progress, 0, -screen.width * ASIDE) : 0 }] },
  overlayStyle: { opacity: from(progress, 0, SHADE / 2) },
});
const drift: StackCardStyleInterpolator = ({ current: { progress } }) => ({ cardStyle: { opacity: progress, transform: [{ translateX: from(progress, NUDGE) }] } });

const look = (cardStyleInterpolator: StackCardStyleInterpolator, rest: StackNavigationOptions = {}): StackNavigationOptions => ({ cardStyleInterpolator, ...rest });
const CLEAR = { presentation: 'transparentModal' as const, cardStyle: { backgroundColor: 'transparent' } };

export const Screens = Stack;
export function useLooks(phone: boolean) {
  const still = useStill();
  return {
    every: {
      headerShown: false, headerMode: 'float', animation: still ? 'none' : 'default', gestureDirection: 'vertical', gestureEnabled: false, transitionSpec, cardStyle: { backgroundColor: color.pink },
      cardOverlay: ({ style }) => <Animated.View style={[{ flex: 1, pointerEvents: 'none', backgroundColor: color.ink }, style]} />,
    } satisfies StackNavigationOptions as StackNavigationOptions,
    landing: look(fade),
    page: phone ? look(push) : look(drift, { transitionSpec: soft }),
    sheet: phone ? look(rise, { presentation: 'modal' }) : look(float, { ...CLEAR, transitionSpec: soft }),
    story: phone ? look(rise, CLEAR) : look(float, { ...CLEAR, transitionSpec: soft }),
  };
}

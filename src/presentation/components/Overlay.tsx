import type { ReactNode } from 'react';
import { Platform } from 'react-native';
import { FullWindowOverlay } from 'react-native-screens';

// En iPhone las hojas viven por encima de la app: sin esto, lo que va encima de todo quedaría detrás de ellas.
export const Overlay = ({ children }: { children: ReactNode }) => (Platform.OS === 'ios' ? <FullWindowOverlay unstable_accessibilityContainerViewIsModal={false}>{children}</FullWindowOverlay> : children);

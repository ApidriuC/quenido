import type { BirdColor } from '../../domain/nest/nest';

export const color = {
  ink: '#451031', soft: '#7a3a61', blue: '#2b50f0', pink: '#ffd0e1', sky: '#ff9cc3', blush: '#ffe0ec',
  white: '#ffffff', yellow: '#ffd63d', mint: '#7fdcc0', green: '#3fc39f', heart: '#e01e63', danger: '#a80f45',
} as const;

export const depth = {
  raised: '0px 5px 0px #1a349f, 0px 9px 14px rgba(69, 16, 49, 0.22)',
  sunk: '0px 1px 0px #1a349f, 0px 2px 5px rgba(69, 16, 49, 0.2)',
  bar: '0px -5px 20px rgba(69, 16, 49, 0.2), 0px -1px 3px rgba(69, 16, 49, 0.1)',
} as const;

// NEST_RISE es lo que el botón del nido sobresale por encima de la barra.
export const BAR_CURVE = 28, NEST_RISE = 30;

export const font = {
  regular: 'Fredoka_400Regular', medium: 'Fredoka_500Medium', semibold: 'Fredoka_600SemiBold', bold: 'Fredoka_700Bold',
} as const;

export type Plume = { main: string; dark: string; belly: string; tint: string };
export const plumes: Record<BirdColor | 'gris', Plume & { label: string }> = {
  azul: { label: 'Azul', main: '#3f7bff', dark: '#2450cf', belly: '#cfe0ff', tint: '#dbe4ff' },
  coral: { label: 'Coral', main: '#ff6148', dark: '#d13a2a', belly: '#ffe0c9', tint: '#ffded8' },
  amarillo: { label: 'Amarillo', main: '#ffc933', dark: '#dd9500', belly: '#fff3c9', tint: '#fff0c2' },
  menta: { label: 'Menta', main: '#35c39b', dark: '#1b8f6f', belly: '#d5f7ea', tint: '#d3f5e8' },
  lila: { label: 'Lila', main: '#9a6bf2', dark: '#6f3fd0', belly: '#e9dcff', tint: '#ece2ff' },
  rosa: { label: 'Rosa', main: '#ff7ab0', dark: '#d8457f', belly: '#ffe3ee', tint: '#ffe6f0' },
  naranja: { label: 'Naranja', main: '#ff9238', dark: '#d96a00', belly: '#ffe9cf', tint: '#ffe9d3' },
  cafe: { label: 'Café', main: '#b0713c', dark: '#7f4b20', belly: '#f3dfc8', tint: '#f3e4d4' },
  gris: { label: 'Gris', main: '#d3c2cc', dark: '#ab97a4', belly: '#f1e9ee', tint: '#f3ebef' },
};

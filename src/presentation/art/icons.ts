export type Icon = { id: string; label: string; tone: string; d: string };

export const ICONS: Icon[] = [
  { id: 'luz', label: 'Luz', tone: '#e08a00', d: 'M13 3 5 14h6l-1 7 8 -11h-6z' },
  { id: 'agua', label: 'Agua', tone: '#0a86c9', d: 'M12 3c4 5 6 8 6 11a6 6 0 0 1 -12 0c0 -3 2 -6 6 -11z' },
  { id: 'gas', label: 'Gas', tone: '#e2451f', d: 'M12 3c1 4 6 6 6 11a6 6 0 0 1 -12 0c0 -2 1 -4 2 -5 0 2 1 3 2 3 1 -3 0 -6 2 -9z' },
  { id: 'internet', label: 'Internet', tone: '#2b50f0', d: 'M3 10a13 13 0 0 1 18 0M6.5 14a8 8 0 0 1 11 0M12 18.5h0.01' },
  { id: 'celular', label: 'Celular', tone: '#0b8f6d', d: 'M8 3h8a1 1 0 0 1 1 1v16a1 1 0 0 1 -1 1H8a1 1 0 0 1 -1 -1V4a1 1 0 0 1 1 -1zM11 18h2' },
  { id: 'casa', label: 'Casa', tone: '#c2185b', d: 'M4 11 12 4l8 7v9h-5v-6H9v6H4z' },
  { id: 'gym', label: 'Gimnasio', tone: '#7a3fe0', d: 'M3 10v4M6.5 7v10M17.5 7v10M21 10v4M6.5 12h11' },
  { id: 'tv', label: 'Televisión', tone: '#d0216a', d: 'M4 8h16v11H4zM8 3l4 5 4 -5' },
  { id: 'musica', label: 'Música', tone: '#7a3fe0', d: 'M9 18V6l11 -2v12M4 18a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0zM15 16a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0z' },
  { id: 'carro', label: 'Carro', tone: '#e2451f', d: 'M3 17v-5l2 -1 2 -5h10l2 5 2 1v5zM5 11h14M5.5 17.5a2 2 0 1 0 4 0a2 2 0 1 0 -4 0zM14.5 17.5a2 2 0 1 0 4 0a2 2 0 1 0 -4 0z' },
  { id: 'moto', label: 'Moto', tone: '#2b50f0', d: 'M2 16.5a3 3 0 1 0 6 0a3 3 0 1 0 -6 0zM16 16.5a3 3 0 1 0 6 0a3 3 0 1 0 -6 0zM5 16.5 9 11h6l4 5.5M9 11H5M15 11l-1.5 -5H17M9 16.5h4l2 -5.5' },
  { id: 'bus', label: 'Transporte', tone: '#0b8f6d', d: 'M5 4h14v13H5zM5 11h14M8 17v3M16 17v3M8 14h0.01M16 14h0.01' },
  { id: 'tarjeta', label: 'Tarjeta', tone: '#0a86c9', d: 'M3 6h18v12H3zM3 10.5h18M7 14.5h3' },
  { id: 'estudio', label: 'Estudio', tone: '#451031', d: 'M12 5 2 10l10 5 10 -5zM6 12v5c3 3 9 3 12 0' },
  { id: 'mascota', label: 'Mascota', tone: '#a8571a', d: 'M12 12c-3 0 -5 3 -5 5s2 3 5 2c3 1 5 0 5 -2s-2 -5 -5 -5zM3.8 11a1.2 1.2 0 1 0 2.4 0a1.2 1.2 0 1 0 -2.4 0zM7.8 6.5a1.2 1.2 0 1 0 2.4 0a1.2 1.2 0 1 0 -2.4 0zM13.8 6.5a1.2 1.2 0 1 0 2.4 0a1.2 1.2 0 1 0 -2.4 0zM17.8 11a1.2 1.2 0 1 0 2.4 0a1.2 1.2 0 1 0 -2.4 0z' },
  { id: 'corazon', label: 'Amor', tone: '#e01e63', d: 'M12 20S4 15 4 9a4 4 0 0 1 8 -1 4 4 0 0 1 8 1c0 6 -8 11 -8 11z' },
  { id: 'torta', label: 'Cumpleaños', tone: '#d0216a', d: 'M4 20v-8h16v8zM4 15c3 3 5 -2 8 0s5 2 8 0M12 12V8M12 4.5v0.01' },
  { id: 'regalo', label: 'Regalo', tone: '#7a3fe0', d: 'M4 12h16v8H4zM3 8h18v4H3zM12 8v12M12 8C9 2 4 5 8 8M12 8c3 -6 8 -3 4 0' },
  { id: 'cena', label: 'Comida', tone: '#e2451f', d: 'M7 21V3M4 3v5a3 3 0 0 0 6 0V3M17 21V3c-3 2 -4 6 -4 10h4' },
  { id: 'cine', label: 'Cine', tone: '#451031', d: 'M4 10h16v10H4zM4 10 3 6l16 -3 1 4zM9 5l2 3.5M14 4l2 3.5' },
  { id: 'diente', label: 'Odontología', tone: '#0a86c9', d: 'M7 4C3 4 3 9 4 12s1 8 3 8 2 -6 5 -6 3 6 5 6 2 -5 3 -8 1 -8 -3 -8c-2 0 -3 1 -5 1S9 4 7 4z' },
  { id: 'salud', label: 'Salud', tone: '#e01e63', d: 'M9 4h6v5h5v6h-5v5H9v-5H4V9h5z' },
  { id: 'avion', label: 'Viaje', tone: '#2b50f0', d: 'M12 3c-1 0 -1.5 2 -1.5 4v3L3 14v2l7.5 -2v4L8 20v1l4 -1 4 1v-1l-2.5 -2v-4l7.5 2v-2l-7.5 -4V7c0 -2 -0.5 -4 -1.5 -4z' },
  { id: 'playa', label: 'Playa', tone: '#e08a00', d: 'M12 21V4M3 12a9 8 0 0 1 18 0zM8.5 12c0 -4 1 -6 3.5 -8M15.5 12c0 -4 -1 -6 -3.5 -8' },
  { id: 'globo', label: 'Fiesta', tone: '#e2451f', d: 'M12 15c-4 0 -6 -4 -6 -6.5a6 5.5 0 0 1 12 0C18 11 16 15 12 15zM12 15c0 3 -2 3 -1 6' },
  { id: 'navidad', label: 'Navidad', tone: '#0b8f6d', d: 'M12 3 6.5 11H10l-5 7h14l-5 -7h3.5zM12 18v3' },
  { id: 'estrella', label: 'Especial', tone: '#e08a00', d: 'M12 3l2.7 5.8 6.3 0.8 -4.6 4.3 1.2 6.2L12 17l-5.6 3.1 1.2 -6.2L3 9.6l6.3 -0.8z' },
  { id: 'cafe', label: 'Café', tone: '#a8571a', d: 'M5 9h12v5a5 5 0 0 1 -5 5h-2a5 5 0 0 1 -5 -5zM17 10h2a2 2 0 0 1 0 4.5h-2M8.5 3v3M13 3v3' },
  { id: 'mercado', label: 'Mercado', tone: '#0b8f6d', d: 'M2 4h3l2.5 11h10L20 7H6M7.7 19a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0 -2.6 0zM14.7 19a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0 -2.6 0z' },
  { id: 'ropa', label: 'Ropa', tone: '#d0216a', d: 'M8 4 2.5 7.5 5 11.5 7 10.5V20h10v-9.5l2 1 2.5 -4L16 4c-1 3 -7 3 -8 0z' },
  { id: 'anillo', label: 'Boda', tone: '#7a3fe0', d: 'M6 15a6 6 0 1 0 12 0a6 6 0 1 0 -12 0zM9 3h6l2 3 -5 3 -5 -3z' },
  { id: 'juego', label: 'Juegos', tone: '#451031', d: 'M7 8h10a4 4 0 0 1 4 4l0.5 4a2.5 2.5 0 0 1 -4.5 1l-1 -1.5H8L7 17a2.5 2.5 0 0 1 -4.5 -1L3 12a4 4 0 0 1 4 -4zM8 10.5v3M6.5 12h3M16 12h0.01' },
  { id: 'dinero', label: 'Dinero', tone: '#0b8f6d', d: 'M3 6h18v12H3zM9 12a3 3 0 1 0 6 0a3 3 0 1 0 -6 0zM6.5 12h0.01M17.5 12h0.01' },
  { id: 'maletin', label: 'Trabajo', tone: '#a8571a', d: 'M3 8h18v12H3zM9 8V4h6v4M3 13h18' },
  { id: 'camara', label: 'Fotos', tone: '#0a86c9', d: 'M3 8h5l2 -3h4l2 3h5v11H3zM8.8 13a3.2 3.2 0 1 0 6.4 0a3.2 3.2 0 1 0 -6.4 0z' },
  { id: 'flor', label: 'Flores', tone: '#c2185b', d: 'M9.7 4.8a2.3 2.3 0 1 0 4.6 0a2.3 2.3 0 1 0 -4.6 0zM13.7 8a2.3 2.3 0 1 0 4.6 0a2.3 2.3 0 1 0 -4.6 0zM12.100000000000001 12.4a2.3 2.3 0 1 0 4.6 0a2.3 2.3 0 1 0 -4.6 0zM7.3 12.4a2.3 2.3 0 1 0 4.6 0a2.3 2.3 0 1 0 -4.6 0zM5.7 8a2.3 2.3 0 1 0 4.6 0a2.3 2.3 0 1 0 -4.6 0zM12 15v6M12 20c2 -3 4 -3 6 -3' },
];

export const iconOf = (id: string): Icon => ICONS.find((icon) => icon.id === id) ?? ICONS[0]!;

const FIRST = {
  out: ['mercado', 'cena', 'ropa', 'cine', 'bus', 'regalo', 'mascota'],
  in: ['dinero', 'maletin', 'regalo', 'casa', 'moto', 'estrella', 'tarjeta'],
  event: ['corazon', 'cena', 'cine', 'torta', 'regalo', 'avion', 'diente'],
  bill: ['casa', 'luz', 'agua', 'gas', 'internet', 'celular', 'tv'],
};
export type IconSet = keyof typeof FIRST;
export const iconsFor = (set: IconSet): Icon[] => [...FIRST[set].map(iconOf), ...ICONS.filter((icon) => !FIRST[set].includes(icon.id))];

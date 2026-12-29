import { createContext, useContext } from 'react';

// Con un valor, los dibujos llenan su espacio y muestran más paisaje en vez de crecer. El número es el alto mínimo de paisaje que se ve.
export const Stage = createContext<number | null>(null);

export function useView(height: number, shift = 0) {
  const room = useContext(Stage), tall = Math.max(height, room ?? 0);
  return { open: room !== null, viewBox: `${-shift} ${(height - tall) / 2} 390 ${tall}` };
}

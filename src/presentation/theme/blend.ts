const parts = (hex: string) => [1, 3, 5].map((from) => parseInt(hex.slice(from, from + 2), 16));

// Mezcla dos colores: con 0 queda el primero y con 1 el segundo.
export function blend(hex: string, other: string, share: number) {
  const end = parts(other);
  return `#${parts(hex).map((value, i) => Math.round(value + (end[i]! - value) * share).toString(16).padStart(2, '0')).join('')}`;
}

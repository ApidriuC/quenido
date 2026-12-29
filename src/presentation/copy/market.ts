import type { Aisle } from '../../domain/market/market';
import { listed } from './words';

export const AISLE_NAMES: [Aisle, string][] = [['fresh', 'Frutas y verduras'], ['dairy', 'Lácteos y huevos'], ['meat', 'Carnes'], ['pantry', 'Despensa'], ['cleaning', 'Aseo'], ['other', 'Otros']];
export const aisleName = (aisle: Aisle) => AISLE_NAMES.find(([id]) => id === aisle)![1];

const MANY_NAMES = 6;
export const countThings = (count: number) => `${count} ${count === 1 ? 'cosa' : 'cosas'}`;
const smaller = (name: string) => name.charAt(0).toLowerCase() + name.slice(1);

export function leftText(missing: number, all: number): string {
  if (!all) return 'No falta nada en la casa';
  return missing ? `${missing === 1 ? 'Falta' : 'Faltan'} ${missing} de ${countThings(all)}` : '¡Ya está todo!';
}

export function boughtText(names: string[], missing: number): string {
  const few = names.length > MANY_NAMES ? names.slice(0, MANY_NAMES - 1) : names, rest = names.length - few.length;
  const bought = names.length ? `${listed([...few.map((name, i) => (i ? smaller(name) : name)), ...(rest ? [`${countThings(rest)} más`] : [])])}. ` : '';
  return `${bought}${missing ? `${missing === 1 ? 'Sigue' : 'Siguen'} ${countThings(missing)} en la lista.` : 'La lista queda vacía.'}`;
}

export type Size = 'phone' | 'tablet' | 'desk';

export const sizeOf = (width: number): Size => (width >= 1000 ? 'desk' : width >= 700 ? 'tablet' : 'phone');
export const cellsOf = (width: number) => (width >= 1200 ? 4 : width >= 700 ? 3 : 2);

// Las franjas del paisaje empiezan antes del borde izquierdo y sobra una, para que al correr nunca se vea dónde acaban.
export function coverWith(strip: number, left: number, width: number) {
  const start = left > 0 ? left - Math.ceil(left / strip) * strip : left;
  return { start, times: Math.ceil((width - start) / strip) + 1 };
}

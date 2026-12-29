import { describe, expect, it } from 'vitest';
import { LATE, wakeHeart, wakePose } from '../src/presentation/art/wake';

describe('los huevitos de la entrada', () => {
  it('empiezan dormidos y terminan despiertos y quietos en su puesto', () => {
    for (const late of [0, LATE]) {
      expect(wakePose(0, late).shut).toBe(true);
      const end = wakePose(1, late);
      expect(end.shut).toBe(false);
      for (const [key, value] of [['lean', 0], ['hop', 0], ['squash', 1]] as const) { expect(wakePose(0, late)[key]).toBeCloseTo(value, 9); expect(end[key]).toBeCloseTo(value, 9); }
    }
    expect(wakeHeart(0).size).toBe(0);
    expect(wakeHeart(1).glow).toBe(0);
  });

  it('se mueven sin brincos entre un cuadro y otro', () => {
    for (let i = 1; i <= 180; i++) {
      const now = wakePose(i / 180), before = wakePose((i - 1) / 180);
      expect(Math.abs(now.lean - before.lean)).toBeLessThan(2.2);
      expect(Math.abs(now.hop - before.hop)).toBeLessThan(2.5);
    }
  });
});

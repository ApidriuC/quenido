import type { SoundName } from '../../application/ports';

type Step = [at: number, pitch: number];
type Steps = [Step, ...Step[]];
const HUSH = 0.0001, ATTACK = 0.012;

export function tunesFor(audio: BaseAudioContext, out: AudioNode): Record<SoundName, (t: number) => void> {
  const swell = (t: number, peak: number, lasts: number, volume: number) => {
    const gain = audio.createGain();
    gain.gain.setValueAtTime(HUSH, t);
    gain.gain.exponentialRampToValueAtTime(volume, t + peak);
    gain.gain.exponentialRampToValueAtTime(HUSH, t + lasts);
    gain.connect(out);
    return gain;
  };
  const tone = (t: number, [[, first], ...rest]: Steps, lasts: number, volume: number, type: OscillatorType = 'sine') => {
    const voice = audio.createOscillator();
    voice.type = type;
    voice.frequency.setValueAtTime(first, t);
    for (const [at, pitch] of rest) voice.frequency.exponentialRampToValueAtTime(pitch, t + at * lasts);
    voice.connect(swell(t, Math.min(ATTACK, lasts / 4), lasts, volume));
    voice.start(t);
    voice.stop(t + lasts + 0.02);
  };
  // Ruido filtrado: sirve de aire, papel, escoba o cáscara según el tono y lo que dure.
  const air = (t: number, from: number, to: number, lasts: number, volume: number, focus = 1.2, peak = 0.3) => {
    const size = Math.ceil(audio.sampleRate * lasts), noise = audio.createBuffer(1, size, audio.sampleRate), samples = noise.getChannelData(0);
    for (let i = 0; i < size; i++) samples[i] = Math.random() * 2 - 1;
    const source = audio.createBufferSource(), filter = audio.createBiquadFilter();
    source.buffer = noise;
    filter.type = 'bandpass';
    filter.Q.value = focus;
    filter.frequency.setValueAtTime(from, t);
    filter.frequency.exponentialRampToValueAtTime(to, t + lasts);
    source.connect(filter);
    filter.connect(swell(t, lasts * peak, lasts, volume));
    source.start(t);
  };
  const flat = (t: number, pitch: number, lasts: number, volume: number) => tone(t, [[0, pitch]], lasts, volume);
  const bell = (t: number, pitch: number, lasts: number, volume: number) => { flat(t, pitch, lasts, volume); flat(t, pitch * 2, lasts * 0.6, volume * 0.35); flat(t, pitch * 3.01, lasts * 0.35, volume * 0.18); };
  const clink = (t: number, pitch: number, volume: number) => { flat(t, pitch, 0.32, volume); flat(t, pitch * 2.76, 0.2, volume * 0.45); flat(t, pitch * 5.4, 0.09, volume * 0.25); };
  const peep = (t: number, pitch: number, volume: number) => { const rise = (by: number): Steps => [[0, pitch * by], [0.35, pitch * by * 1.45], [1, pitch * by * 1.1]]; tone(t, rise(1), 0.1, volume); tone(t, rise(2), 0.07, volume * 0.2); };
  const plop = (t: number, pitch: number, volume: number) => tone(t, [[0, pitch], [1, pitch * 2.1]], 0.08, volume);
  const crack = (t: number) => { air(t, 3200, 1400, 0.035, 1, 2, 0.05); air(t + 0.045, 2600, 1100, 0.03, 0.8, 2, 0.05); };

  return {
    coin(t) { clink(t, 1568, 0.3); clink(t + 0.09, 2093, 0.34); },
    egg(t) { clink(t, 1760, 0.26); plop(t + 0.12, 240, 0.4); tone(t + 0.13, [[0, 180], [1, 120]], 0.16, 0.3, 'triangle'); },
    party(t) { air(t, 500, 1800, 0.09, 0.9, 0.8, 0.08); tone(t, [[0, 420], [1, 90]], 0.11, 0.5); [1319, 1568, 1976, 2349, 2637].forEach((pitch, i) => bell(t + 0.1 + i * 0.065, pitch, 0.4, 0.13)); },
    hatch(t) { crack(t); crack(t + 0.16); peep(t + 0.38, 2300, 0.28); [523, 659, 784, 1047].forEach((pitch, i) => bell(t + 0.55 + i * 0.11, pitch, i === 3 ? 1.1 : 0.45, 0.22)); bell(t + 0.88, 1319, 1, 0.12); },
    streak(t) { air(t, 260, 1500, 0.42, 0.75, 0.7, 0.55); for (const late of [0.12, 0.2, 0.31]) air(t + late, 4200, 2600, 0.018, 0.5, 2, 0.05); [440, 554, 659, 880].forEach((pitch, i) => bell(t + 0.34 + i * 0.055, pitch, 0.8, 0.17)); },
    kiss(t) { air(t, 1800, 4200, 0.09, 0.35, 3, 0.7); tone(t + 0.08, [[0, 480], [1, 1500]], 0.055, 0.45); air(t + 0.125, 2600, 1500, 0.03, 0.7, 1.5, 0.05); peep(t + 0.3, 2100, 0.26); peep(t + 0.43, 2600, 0.24); },
    note(t) { air(t, 1400, 5200, 0.11, 0.4, 0.9, 0.5); air(t + 0.13, 3800, 1700, 0.05, 0.6, 1.2, 0.08); tone(t + 0.14, [[0, 300], [1, 170]], 0.07, 0.4); peep(t + 0.34, 2200, 0.24); },
    chore(t) { air(t, 1700, 3600, 0.15, 0.42, 1, 0.45); air(t + 0.19, 3400, 1700, 0.15, 0.42, 1, 0.45); bell(t + 0.42, 1175, 0.6, 0.27); bell(t + 0.51, 1568, 0.7, 0.2); },
    tick(t) { air(t, 2400, 4400, 0.07, 0.35, 1.5, 0.4); plop(t + 0.07, 520, 0.32); },
    oops(t) { tone(t, [[0, 392], [1, 370]], 0.17, 0.3, 'triangle'); tone(t + 0.19, [[0, 311], [1, 277]], 0.3, 0.3, 'triangle'); },
  };
}

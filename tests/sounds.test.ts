import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSoundService } from '../src/application/sounds/soundService';
import type { SoundName } from '../src/application/ports';
import { createSpeaker } from '../src/infrastructure/sound/speaker.web';
import { tunesFor } from '../src/infrastructure/sound/tunes';

const NAMES: SoundName[] = ['coin', 'egg', 'party', 'hatch', 'streak', 'kiss', 'note', 'chore', 'tick', 'oops'];

function box(start: Record<string, string> = {}) {
  const kept = new Map(Object.entries(start));
  return { kept, store: { read: async (key: string) => kept.get(key) ?? null, write: async (key: string, value: string) => void kept.set(key, value), remove: async (key: string) => void kept.delete(key) } };
}

describe('quién decide si suena', () => {
  const setup = (start?: Record<string, string>, can = true) => { const log: string[] = [], { kept, store } = box(start); return { log, kept, store, speaker: { can, listen: (on: boolean) => void log.push(on ? 'atento' : 'callado'), play: (name: string) => void log.push(name) } }; };

  it('empieza prendido y recuerda si lo apagaron', async () => {
    const { log, kept, store, speaker } = setup(), sounds = createSoundService({ speaker, store });
    await sounds.ready;
    sounds.play('coin');
    await sounds.change(false);
    sounds.play('coin');
    expect(log).toEqual(['atento', 'coin', 'callado']);
    expect(sounds.on()).toBe(false);
    const again = setup(Object.fromEntries(kept)), later = createSoundService({ speaker: again.speaker, store: again.store });
    await later.ready;
    later.play('kiss');
    expect(again.log).toEqual(['callado']);
    await later.change(true);
    later.play('kiss');
    expect(again.log).toEqual(['callado', 'atento', 'kiss']);
    expect(again.kept.size).toBe(0);
  });

  it('lo que escojan mientras se lee lo guardado manda', async () => {
    const { log, store, speaker } = setup(), sounds = createSoundService({ speaker, store });
    void sounds.change(false);
    await sounds.ready;
    expect(sounds.on()).toBe(false);
    expect(log).toEqual(['callado']);
  });

  it('sigue si el celular no deja leer ni guardar, y no hace nada donde no hay sonido', async () => {
    const broken = async () => { throw new Error('lleno'); }, { log, speaker } = setup(), sounds = createSoundService({ speaker, store: { read: broken, write: broken, remove: broken } });
    await sounds.ready;
    await sounds.change(false);
    expect(log).toEqual(['atento', 'callado']);
    const mute = setup({}, false), none = createSoundService({ speaker: mute.speaker, store: mute.store });
    await none.ready;
    none.play('coin');
    expect(mute.log).toEqual([]);
  });
});

function fakeAudio(allowed = true) {
  const log: { starts: number[]; ends: number[]; ramps: number[]; state: string[] } = { starts: [], ends: [], ramps: [], state: [] };
  const param = () => ({ value: 0, setValueAtTime: (v: number) => void log.ramps.push(v), exponentialRampToValueAtTime: (v: number, at: number) => { log.ramps.push(v); log.ends.push(at); } });
  const node = () => ({ connect: () => undefined, gain: param(), frequency: param(), Q: param(), start: (t: number) => void log.starts.push(t), stop: () => undefined });
  const audio = {
    state: 'suspended', currentTime: 5, sampleRate: 8000, destination: {}, allowed, waiting: [] as (() => void)[],
    createGain: node, createOscillator: node, createBiquadFilter: node, createBufferSource: node, createBuffer: (_: number, size: number) => ({ getChannelData: () => new Float32Array(size) }),
    resume() { return new Promise<void>((resolve) => { const go = () => { this.state = 'running'; log.state.push('suena'); resolve(); }; if (this.allowed) go(); else this.waiting.push(go); }); },
    async suspend() { this.state = 'suspended'; log.state.push('descansa'); },
  };
  return { audio, log };
}

describe('las tonadas', () => {
  it.each(NAMES)('%s es corta y no le pide al navegador una rampa hasta cero', (name) => {
    const { audio, log } = fakeAudio();
    tunesFor(audio as unknown as BaseAudioContext, {} as AudioNode)[name](2);
    expect(log.starts.length).toBeGreaterThan(0);
    expect(Math.min(...log.starts)).toBeGreaterThanOrEqual(2);
    expect(Math.max(...log.ends) - 2).toBeLessThan(2.1);
    expect(Math.min(...log.ramps)).toBeGreaterThan(0);
  });
});

describe('el parlante del navegador', () => {
  function setup(allowed = true) {
    const { audio, log } = fakeAudio(allowed), hears = new Map<string, () => void>(), made = { count: 0 };
    const hub = { addEventListener: (name: string, hear: () => void) => void hears.set(name, hear), removeEventListener: (name: string) => void hears.delete(name) };
    const page = { ...hub, AudioContext: function () { made.count++; return audio; }, document: { ...hub, hidden: false }, navigator: { audioSession: { type: 'auto' } } };
    return { audio, log, hears, made, page, speaker: createSpeaker(page as unknown as Window & typeof globalThis) };
  }
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it('no gasta nada hasta el primer toque y respeta la música y el modo silencio', async () => {
    const { log, hears, made, page, speaker } = setup();
    speaker.listen(true);
    expect(made.count).toBe(0);
    expect(page.navigator.audioSession.type).toBe('ambient');
    hears.get('click')?.();
    await speaker.play('coin');
    expect(made.count).toBe(1);
    expect(Math.min(...log.starts)).toBeCloseTo(5.03);
  });

  it('espera lo pedido antes de sonar', async () => {
    const { log, speaker } = setup();
    speaker.listen(true);
    await speaker.play('kiss', 0.5);
    expect(Math.min(...log.starts)).toBeCloseTo(5.53);
  });

  it('si el permiso llega tarde se queda callado en vez de sonar a destiempo', async () => {
    const { audio, log, speaker } = setup(false);
    speaker.listen(true);
    const played = speaker.play('coin');
    vi.advanceTimersByTime(5000);
    audio.waiting.forEach((go) => go());
    await played;
    expect(log.starts).toEqual([]);
  });

  it('descansa sin uso y al salir de la app, y apagado deja de escuchar', async () => {
    const { audio, log, hears, page, speaker } = setup();
    speaker.listen(true);
    await speaker.play('tick');
    vi.advanceTimersByTime(16_000);
    expect(audio.state).toBe('suspended');
    await speaker.play('tick');
    expect(audio.state).toBe('running');
    page.document.hidden = true;
    hears.get('visibilitychange')?.();
    expect(audio.state).toBe('suspended');
    const before = log.starts.length;
    await speaker.play('tick');
    expect(log.starts.length).toBe(before);
    speaker.listen(false);
    expect(hears.size).toBe(0);
  });
});

import type { KeyValueStore, SoundName, Speaker } from '../ports';

const KEY = 'quenido.sounds', OFF = 'off';

export function createSoundService({ speaker, store }: { speaker: Speaker; store: KeyValueStore }) {
  let on = speaker.can, chosen = false;
  const follow = (wanted: boolean) => { on = wanted; speaker.listen(wanted); };
  const ready = !speaker.can ? Promise.resolve() : store.read(KEY).catch(() => null).then((saved) => { if (!chosen) follow(saved !== OFF); });

  return {
    can: speaker.can, ready,
    on: () => on,
    change(wanted: boolean) {
      chosen = true;
      follow(wanted);
      return (wanted ? store.remove(KEY) : store.write(KEY, OFF)).catch(() => undefined);
    },
    play: (name: SoundName, after?: number) => { if (on) void speaker.play(name, after); },
  };
}

export type SoundService = ReturnType<typeof createSoundService>;

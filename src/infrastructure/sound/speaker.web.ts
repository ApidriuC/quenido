import type { SoundName, Speaker } from '../../application/ports';
import { tunesFor } from './tunes';

const GESTURES = ['pointerup', 'touchend', 'click', 'keydown'], VOLUME = 0.9, SOON = 0.03, LATE = 350, REST = 15_000;

export function createSpeaker(page: Window & typeof globalThis): Speaker {
  let audio: AudioContext | null = null, tunes: ReturnType<typeof tunesFor> | null = null, rest: ReturnType<typeof setTimeout> | undefined, listening = false;

  const sleep = () => { clearTimeout(rest); if (audio?.state === 'running') void audio.suspend().catch(() => undefined); };
  // El navegador solo deja sonar después de un toque, así que se prepara con cada uno y descansa si no pasa nada.
  const wake = () => {
    if (!audio) {
      audio = new page.AudioContext();
      const volume = audio.createGain();
      volume.gain.value = VOLUME;
      volume.connect(audio.destination);
      tunes = tunesFor(audio, volume);
    }
    clearTimeout(rest);
    rest = setTimeout(sleep, REST);
    return audio.state === 'running' ? Promise.resolve() : audio.resume().catch(() => undefined);
  };
  const touch = () => void wake(), hide = () => { if (page.document.hidden) sleep(); };

  return {
    can: 'AudioContext' in page,
    listen(on) {
      if (on === listening) return;
      listening = on;
      // Se mezcla con la música que esté sonando y se calla con el celular en silencio.
      const session = (page.navigator as Navigator & { audioSession?: { type: string } }).audioSession;
      if (on && session) session.type = 'ambient';
      for (const gesture of GESTURES) if (on) page.addEventListener(gesture, touch, { capture: true, passive: true }); else page.removeEventListener(gesture, touch, { capture: true });
      if (on) page.document.addEventListener('visibilitychange', hide); else { page.document.removeEventListener('visibilitychange', hide); sleep(); }
    },
    async play(name: SoundName, after = 0) {
      if (page.document.hidden) return;
      const asked = Date.now();
      await wake();
      // Si el permiso llegó tarde, el momento ya pasó y es mejor quedarse callado.
      if (audio?.state === 'running' && Date.now() - asked < LATE) tunes?.[name](audio.currentTime + SOON + after);
    },
  };
}

export const speaker: Speaker = typeof window === 'undefined' ? { can: false, listen: () => undefined, play: () => undefined } : createSpeaker(window);

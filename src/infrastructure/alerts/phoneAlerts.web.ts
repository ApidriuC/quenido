import type { AlertGateway, AlertPermission } from '../../application/ports';
import { isReminderGroup, type LiveChoices } from '../../domain/reminders/reminders';
import { done, fail } from '../../domain/shared/result';
import type { Supabase } from '../supabase/client';
import { toFailure, type RemoteError } from '../supabase/errors';

const EVERY = 60_000;

// Se lee antes de que la navegación cambie la dirección con la que el aviso abrió la app.
let opened = new URLSearchParams(location.search).get('aviso');

const toText = (key: ArrayBuffer | null) => btoa(String.fromCharCode(...new Uint8Array(key ?? new ArrayBuffer(0)))).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
const toBytes = (text: string) => Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), (letter) => letter.charCodeAt(0));

function practiceAlerts(): AlertGateway {
  let permission: AlertPermission = 'unasked';
  return { permission: async () => permission, ask: async () => (permission = 'granted'), test: async () => done, replace: async () => undefined, wipe: async () => undefined, watch: () => () => undefined };
}

export function createPhoneAlerts(db: Supabase | null): AlertGateway {
  if (!db || __DEV__) return practiceAlerts();

  let nextTest = 0;
  const read = (): AlertPermission => {
    if (!('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window)) return 'missing';
    return Notification.permission === 'default' ? 'unasked' : Notification.permission;
  };
  const call = async <T>(body: object): Promise<T> => {
    const { data, error } = await db.functions.invoke<T>('avisos', { body });
    if (error || !data) throw error ?? new Error('sin respuesta');
    return data;
  };
  const save = async (name: string, args: object) => { const { error } = await db.rpc(name, args); if (error) throw error; };

  const connect = async (check: boolean, live?: LiveChoices): Promise<string> => {
    await navigator.serviceWorker.register('/sw.js');
    const { pushManager } = await navigator.serviceWorker.ready;
    let current = await pushManager.getSubscription();
    if (!current || check) {
      const { key } = await call<{ key: string }>({ do: 'key' });
      if (current && toText(current.options.applicationServerKey) !== key) { await current.unsubscribe(); current = null; }
      current ??= await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toBytes(key) });
    }
    await save('save_device', { p_endpoint: current.endpoint, p_p256dh: toText(current.getKey('p256dh')), p_auth: toText(current.getKey('auth')), p_notes: live?.notes, p_chores: live?.chores, p_streak: live?.streak });
    return current.endpoint;
  };

  return {
    permission: async () => read(),
    // El iPhone solo deja preguntar justo al tocar el botón: antes de esto no puede haber ninguna espera.
    async ask() { if (read() === 'unasked') await Notification.requestPermission(); return read(); },
    async test() {
      if (Date.now() < nextTest) return fail('alert_wait', nextTest);
      try {
        const { sent } = await call<{ sent: number }>({ do: 'hello', endpoint: await connect(true) });
        if (!sent) return fail('alert_unsent');
        nextTest = Date.now() + EVERY;
        return done;
      } catch (error) { return toFailure(error as RemoteError); }
    },
    async replace(alerts, live) {
      await connect(false, live);
      await save('save_alerts', { p_alerts: alerts.map(({ at, group, title, body }) => ({ at: at.toISOString(), kind: group, title, body })) });
    },
    async wipe() {
      const worker = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : undefined;
      if (!worker?.pushManager) return;
      (await worker.getNotifications()).forEach((notice) => notice.close());
      await (await worker.pushManager.getSubscription())?.unsubscribe();
    },
    watch(listener) {
      const tell = (group: unknown) => { if (isReminderGroup(group)) listener(group); };
      const hear = ({ data }: MessageEvent<{ aviso?: unknown } | null>) => tell(data?.aviso);
      if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', hear);
      const first = opened;
      opened = null;
      tell(first);
      return () => { if ('serviceWorker' in navigator) navigator.serviceWorker.removeEventListener('message', hear); };
    },
  };
}

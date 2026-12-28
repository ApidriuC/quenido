import * as Notifications from 'expo-notifications';
import type { Alert, AlertGateway, AlertPermission } from '../../application/ports';
import { isReminderGroup } from '../../domain/reminders/reminders';
import { done } from '../../domain/shared/result';
import type { Supabase } from '../supabase/client';

Notifications.setNotificationHandler({ handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }) });

const read = ({ granted, canAskAgain }: Notifications.NotificationPermissionsStatus): AlertPermission => (granted ? 'granted' : canAskAgain ? 'unasked' : 'denied');

const schedule = ({ at, title, body, group }: Alert) => Notifications.scheduleNotificationAsync({
  content: { title, body, sound: true, data: { group } }, trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at },
});

// El celular programa sus propios avisos, así que no usa el servidor; en la web sí hace falta.
export const createPhoneAlerts = (_server: Supabase | null): AlertGateway => ({
  permission: async () => read(await Notifications.getPermissionsAsync()),
  ask: async () => read(await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false } })),
  async test() {
    await Notifications.scheduleNotificationAsync({ content: { title: '¡Avisos activados!', body: 'Así les llegarán los recordatorios de Quenido.', sound: true }, trigger: null });
    return done;
  },
  async replace(alerts) {
    await Notifications.cancelAllScheduledNotificationsAsync();
    await Promise.all(alerts.map(schedule));
  },
  async wipe() {
    await Notifications.cancelAllScheduledNotificationsAsync();
    await Notifications.dismissAllNotificationsAsync();
  },
  watch(listener) {
    const open = (response: Notifications.NotificationResponse | null) => {
      const group = response?.notification.request.content.data?.group;
      if (!isReminderGroup(group)) return;
      Notifications.clearLastNotificationResponse();
      listener(group);
    };
    const taps = Notifications.addNotificationResponseReceivedListener(open);
    // Si la app estaba cerrada, el toque que la abrió ya pasó: hay que preguntar por él.
    open(Notifications.getLastNotificationResponse());
    return () => taps.remove();
  },
});

import { momentOf, toInstant } from '../../domain/calendar/time';
import { remindersFor, type LiveChoices, type Reminder, type ReminderChoices, type ReminderSource } from '../../domain/reminders/reminders';
import { fail, type Result } from '../../domain/shared/result';
import type { Alert, AlertGateway, AlertPermission, Clock, KeyValueStore } from '../ports';

export type ReminderSettings = ReminderChoices & { offered: boolean };
export type WrittenReminder = Reminder & Pick<Alert, 'title' | 'body'>;

export const FIRST_SETTINGS: ReminderSettings = { bills: true, dates: true, goals: true, notes: true, chores: true, streak: true, offered: false };
const keyOf = (userId: string) => `quenido.reminders.${userId}`;

export function createReminderService({ alerts, store, clock }: { alerts: AlertGateway; store: KeyValueStore; clock: Clock }) {
  let line: Promise<void> = Promise.resolve(), last = '';
  // En fila y sin repetir: la app se actualiza cada rato, pero los avisos solo se reprograman si algo cambió.
  const apply = (mark: string, work: () => Promise<void>) => {
    line = line.then(async () => { if (mark === last) return; last = ''; await work(); last = mark; }).catch(() => undefined);
    return line;
  };
  const permission = (): Promise<AlertPermission> => alerts.permission().catch(() => 'denied' as const);

  return {
    permission,
    ask: () => alerts.ask().catch(permission),
    test: (): Promise<Result> => alerts.test().catch(() => fail('alert_unsent')),
    async settings(userId: string): Promise<ReminderSettings> {
      const saved = await store.read(keyOf(userId)).then((text) => JSON.parse(text ?? 'null') as Record<string, unknown> | null).catch(() => null);
      const pick = (name: keyof ReminderSettings) => { const value = saved?.[name]; return typeof value === 'boolean' ? value : FIRST_SETTINGS[name]; };
      return { bills: pick('bills'), dates: pick('dates'), goals: pick('goals'), notes: pick('notes'), chores: pick('chores'), streak: pick('streak'), offered: pick('offered') };
    },
    saveSettings: (userId: string, settings: ReminderSettings) => store.write(keyOf(userId), JSON.stringify(settings)).catch(() => undefined),
    forget: (userId: string) => store.remove(keyOf(userId)).catch(() => undefined),
    plan: (source: ReminderSource, choices: ReminderChoices) => remindersFor(source, choices, momentOf(clock.now())),
    sync(reminders: WrittenReminder[], { notes, chores, streak }: LiveChoices) {
      const list = reminders.filter(({ group }) => group !== 'chores').map(({ date, time, title, body, group }): Alert => ({ at: toInstant({ date, time }), title, body, group }));
      return apply(JSON.stringify([notes, chores, streak, list]), () => alerts.replace(list, { notes, chores, streak }));
    },
    clear: () => apply('nadie', () => alerts.wipe()),
    watch: alerts.watch,
  };
}

export type ReminderService = ReturnType<typeof createReminderService>;

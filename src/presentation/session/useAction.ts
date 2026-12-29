import { useRef, useState } from 'react';
import { fail, type ErrorCode, type FieldName, type Issues, type Result } from '../../domain/shared/result';
import { errorText, fieldText } from '../copy/errors';
import { useSession } from './SessionProvider';

export type FieldTexts = Partial<Record<FieldName, string>>;
export type Action = {
  busy: boolean; error: string; issues: FieldTexts; tries: number; touch: (field: FieldName) => void;
  run: <T>(work: () => Promise<Result<T>>, then?: (value: T) => void) => Promise<void>;
};

const ANSWERS: Partial<Record<ErrorCode, FieldName>> = {
  bad_code: 'code', email_invalid: 'email', password_simple: 'password', same_password: 'password', invite_invalid: 'invite', invite_own: 'invite', over_goal: 'amount',
};
const NONE = { fields: {} as FieldTexts, checked: false, text: '' };

export function useAction(check?: () => Issues): Action {
  const { services: { sounds } } = useSession(), running = useRef(false), [busy, setBusy] = useState(false), [failed, setFailed] = useState(NONE), [touched, setTouched] = useState<FieldName[]>([]), [tries, setTries] = useState(0);

  async function run<T>(work: () => Promise<Result<T>>, then?: (value: T) => void) {
    if (running.current) return;
    running.current = true;
    setBusy(true); setFailed(NONE); setTouched([]);
    const result = await work().catch(() => fail('unexpected'));
    running.current = false;
    setBusy(false);
    if (result.ok) return then?.(result.value);
    const { code, fields, retryAt } = result, answer = retryAt ? undefined : ANSWERS[code];
    setTries((n) => n + 1);
    sounds.play('oops');
    if (fields) setFailed({ fields: Object.fromEntries(Object.entries(fields).flatMap(([field, issue]) => (issue ? [[field, fieldText(issue)]] : []))), checked: true, text: '' });
    else if (code === 'bad_credentials') setFailed({ fields: { email: '', password: '' }, checked: false, text: errorText(result) });
    else setFailed(answer ? { fields: { [answer]: errorText(result) }, checked: false, text: '' } : { ...NONE, text: errorText(result) });
  }

  // Un campo ya marcado se vuelve a revisar con cada cambio: el rojo se va apenas queda bien.
  const live = touched.length && failed.checked && check ? check() : null, issues: FieldTexts = {};
  for (const field of Object.keys(failed.fields) as FieldName[]) {
    const issue = live?.[field];
    if (issue) issues[field] = fieldText(issue); else if (!live && !touched.includes(field)) issues[field] = failed.fields[field];
  }
  const touch = (field: FieldName) => {
    if (!(field in failed.fields)) return;
    if (failed.checked) setTouched((old) => (old.includes(field) ? old : [...old, field])); else setFailed(NONE);
  };
  const several = failed.checked && Object.keys(failed.fields).length > 1 && Object.keys(issues).length > 0;
  return { busy, error: several ? 'Revisa lo que quedó en rojo.' : failed.text, issues, tries, touch, run };
}

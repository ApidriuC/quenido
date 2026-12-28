import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createAccountService } from '../../src/application/account/accountService';
import { createAttemptGuard } from '../../src/application/account/attemptGuard';
import { createNestService } from '../../src/application/nest/nestService';
import type { AuthEvent, AuthGateway, NestGateway } from '../../src/application/ports';
import { emailIssue, nameIssue, passwordIssue, phoneIssue } from '../../src/domain/account/credentials';
import { cleanInvite } from '../../src/domain/nest/nest';
import { done, fail } from '../../src/domain/shared/result';

const memory = () => { const data = new Map<string, string>(); return { read: async (k: string) => data.get(k) ?? null, write: async (k: string, v: string) => void data.set(k, v), remove: async (k: string) => void data.delete(k) }; };
const form = { fullName: ' Ana Pérez ', email: ' ANA@Ejemplo.com ', phone: '300 000 0000', birthDate: '1997-03-12', password: 'cafe con 3 panes', accepted: true };

let now: number, auth: { [K in keyof AuthGateway]: ReturnType<typeof vi.fn> }, nests: { join: ReturnType<typeof vi.fn> };
let account: ReturnType<typeof createAccountService>, nest: ReturnType<typeof createNestService>;

beforeEach(() => {
  now = Date.UTC(2026, 11, 28, 12);
  const clock = { now: () => new Date(now) }, guard = createAttemptGuard(memory(), clock), good = () => vi.fn(async () => done);
  auth = { signUp: good(), confirmSignUp: good(), resendSignUp: good(), signIn: good(), requestReset: good(), confirmReset: good(), setFirstPassword: good(), changePassword: good(), signOut: good(), watch: vi.fn() };
  nests = { join: good() };
  account = createAccountService({ auth: auth as unknown as AuthGateway, guard, clock });
  nest = createNestService({ nests: { load: vi.fn(), ...nests } as unknown as NestGateway, guard, clock });
});

describe('crear la cuenta', () => {
  it('limpia los datos y solo manda al servidor de cuentas lo indispensable', async () => {
    expect(await account.register(form)).toMatchObject({ ok: true, value: { email: 'ana@ejemplo.com', phone: '3000000000' } });
    expect(auth.signUp).toHaveBeenCalledWith({ email: 'ana@ejemplo.com', fullName: 'Ana Pérez', password: form.password });
  });
  it('el celular es opcional', async () => {
    expect(await account.register({ ...form, phone: '' })).toMatchObject({ ok: true, value: { phone: '' } });
  });
  it('explica qué falta sin llamar al servidor', async () => {
    const cases = { name_required: { fullName: ' \u200b ' }, email_invalid: { email: 'ana@' }, phone_invalid: { phone: '300' }, birth_required: { birthDate: '' }, birth_invalid: { birthDate: '2027-01-01' }, birth_minor: { birthDate: '2010-05-01' }, privacy_required: { accepted: false }, password_short: { password: 'corta1' } };
    for (const [code, change] of Object.entries(cases)) expect(await account.register({ ...form, ...change })).toMatchObject({ ok: false, code });
    expect(auth.signUp).not.toHaveBeenCalled();
  });
});

it('marca todos los campos malos a la vez', async () => {
  expect(await account.register({ fullName: 'An4', email: 'ana@mal', phone: '123', birthDate: '', password: 'corta', accepted: false })).toEqual({
    ok: false, code: 'name_invalid', fields: { fullName: 'name_invalid', email: 'email_invalid', phone: 'phone_invalid', birthDate: 'birth_required', password: 'password_short', privacy: 'privacy_required' },
  });
  expect(await account.signIn('', '')).toMatchObject({ fields: { email: 'email_required', password: 'password_required' } });
});

it('reconoce nombres, correos y celulares reales', () => {
  expect(['Ana', 'María José', 'Zoë', "D’Angelo", 'Núñez-Peña', 'J. Pérez'].map(nameIssue)).toEqual(Array(6).fill(null));
  expect(['A', 'Ana1', '<b>Ana</b>', '--', 'Ana;drop'].map(nameIssue)).toEqual(Array(5).fill('name_invalid'));
  expect(['a@b.co', 'ana.maria+quenido@correo.com.co', 'a_1@sub.dominio.org'].map(emailIssue)).toEqual(Array(3).fill(null));
  expect(['ana', 'ana@', 'ana@correo', '@correo.com', 'ana..m@correo.com', '.ana@correo.com', 'ana@-x.com', 'ana@correo.c', 'a b@correo.com', 'a@b@c.com'].map(emailIssue)).toEqual(Array(10).fill('email_invalid'));
  expect(['3000000000', '2000000000', '300000000', '30000000000'].map(phoneIssue)).toEqual([null, 'phone_invalid', 'phone_invalid', 'phone_invalid']);
});

it('un texto larguísimo no traba la revisión del correo', () => {
  const start = performance.now();
  emailIssue(`${'a'.repeat(120)}@${'a-'.repeat(60)}`); emailIssue(`${'a.'.repeat(120)}@b`);
  expect(performance.now() - start).toBeLessThan(50);
});

it('rechaza contraseñas fáciles de adivinar', () => {
  const personal = ['Ana Carolina', 'carolina.r'];
  expect(['solo letras aqui', '1234567890', 'password2026', 'Quenido2026', 'aaaaaaaaa1', 'carolina97'].map((p) => passwordIssue(p, personal) === null)).toEqual([false, false, false, false, false, false]);
  expect(['cafe con 3 panes', 'M4rtes-de-lluvia'].map((p) => passwordIssue(p, personal))).toEqual([null, null]);
});

describe('intentos fallidos', () => {
  it('frena tras cinco fallos, espera cada vez más y se limpia al acertar', async () => {
    auth.signIn.mockResolvedValue(fail('bad_credentials'));
    for (let i = 0; i < 5; i++) expect(await account.signIn('ana@ejemplo.com', 'mala')).toMatchObject({ code: 'bad_credentials' });
    expect(await account.signIn('ana@ejemplo.com', 'mala')).toEqual(fail('too_many_attempts', now + 30_000));
    expect(auth.signIn).toHaveBeenCalledTimes(5);
    now += 30_001; await account.signIn('ana@ejemplo.com', 'mala');
    expect(await account.signIn('ana@ejemplo.com', 'mala')).toEqual(fail('too_many_attempts', now + 60_000));
    now += 60_001; auth.signIn.mockResolvedValue(done);
    expect((await account.signIn('ana@ejemplo.com', 'buena')).ok).toBe(true);
    auth.signIn.mockResolvedValue(fail('bad_credentials')); await account.signIn('ana@ejemplo.com', 'mala');
    expect(await account.signIn('ana@ejemplo.com', 'mala')).toMatchObject({ code: 'bad_credentials' });
  });
  it('quedarse sin internet no cuenta como fallo', async () => {
    auth.signIn.mockResolvedValue(fail('offline'));
    for (let i = 0; i < 9; i++) expect(await account.signIn('ana@ejemplo.com', 'x')).toMatchObject({ code: 'offline' });
  });
  it('los códigos también tienen tope y los correos se piden de a uno por minuto', async () => {
    auth.confirmSignUp.mockResolvedValue(fail('bad_code'));
    for (let i = 0; i < 5; i++) await account.confirmEmail('ana@ejemplo.com', '000000', form.password);
    expect(auth.setFirstPassword).not.toHaveBeenCalled();
    expect(await account.confirmReset('ana@ejemplo.com', '000000')).toMatchObject({ code: 'too_many_attempts' });
    expect((await account.requestReset('ana@ejemplo.com')).ok).toBe(true);
    expect(await account.requestReset('ana@ejemplo.com')).toEqual(fail('too_many_emails', now + 60_000));
  });
});

describe('confirmar el correo', () => {
  const confirm = () => account.confirmEmail('ana@ejemplo.com', '123 456', form.password);
  const user = { id: 'ana', email: 'ana@ejemplo.com' };
  let seen: unknown[];
  beforeEach(() => {
    seen = [];
    let tell: (event: AuthEvent) => void = () => undefined;
    auth.watch.mockImplementation((listener) => { tell = listener; return () => undefined; });
    auth.confirmSignUp.mockImplementation(async () => { tell({ user, recovering: false }); return done; });
    auth.signOut.mockImplementation(async () => { tell({ user: null, recovering: false }); return done; });
    account.watch((event) => seen.push(event.user?.id ?? null));
  });

  it('guarda la contraseña de quien tiene el código antes de dejarlo entrar', async () => {
    auth.setFirstPassword.mockImplementation(async () => { expect(seen).toEqual([]); return done; });
    expect(await confirm()).toEqual(done);
    expect(auth.confirmSignUp).toHaveBeenCalledWith('ana@ejemplo.com', '123456');
    expect(auth.setFirstPassword.mock.calls).toEqual([[form.password]]);
    expect(auth.changePassword).not.toHaveBeenCalled();
    expect(seen).toEqual(['ana']);
  });
  it('si no se pudo guardar, no deja una sesión a medias', async () => {
    auth.setFirstPassword.mockResolvedValue(fail('offline'));
    expect(await confirm()).toEqual(fail('password_unsaved'));
    expect(auth.setFirstPassword).toHaveBeenCalledTimes(2);
    expect(seen).toEqual([null]);
  });
  it('si se guardó pero se perdió la respuesta, sigue adelante', async () => {
    auth.setFirstPassword.mockResolvedValueOnce(fail('offline')).mockResolvedValueOnce(fail('same_password'));
    expect(await confirm()).toEqual(done);
  });
});

it('al cambiar la contraseña cierra la sesión en todos los celulares', async () => {
  expect((await account.setNewPassword('ana@ejemplo.com', 'M4rtes-de-lluvia')).ok).toBe(true);
  expect(auth.signOut.mock.calls).toEqual([['everywhere']]);
  auth.signOut.mockResolvedValueOnce(fail('offline'));
  await account.setNewPassword('ana@ejemplo.com', 'M4rtes-de-lluvia');
  expect(auth.signOut).toHaveBeenLastCalledWith('here');
});

it('entiende el código de la pareja aunque lo escriban distinto', async () => {
  expect(['NIDO-7K3F-9QWX', 'nido 7k3f 9qwx', '7K3F9QWX', 'NIDO-NID0-ABCD', 'O1IL2345'].map(cleanInvite)).toEqual(['7K3F9QWX', '7K3F9QWX', '7K3F9QWX', 'N1D0ABCD', '01112345']);
  expect(await nest.join('NIDO-12')).toMatchObject({ code: 'invite_incomplete' });
  expect(nests.join).not.toHaveBeenCalled();
});

import { ageOn, isRealDate, type IsoDate } from '../calendar/dates';
import { ADULT_AGE, checkConsent } from './privacy';
import { PATTERNS } from '../shared/patterns';
import type { ErrorCode, Issues } from '../shared/result';

export type Registration = { fullName: string; email: string; phone: string; birthDate: IsoDate; password: string; accepted: boolean };

export const CODE_LENGTH = 6;
export const MIN_PASSWORD = 10;
const COMMON = ['password', 'contrasena', 'contraseña', 'qwerty', '123456', '12345678', 'colombia', 'teamo', 'quenido', 'abc123', 'iloveyou'];

export const cleanEmail = (text: string) => text.trim().toLowerCase();
export const cleanPhone = (text: string) => text.replace(/\D/g, '').slice(0, 10);
export const formatPhone = (phone: string) => [phone.slice(0, 3), phone.slice(3, 6), phone.slice(6)].filter(Boolean).join(' ');
export const cleanCode = (text: string) => text.replace(/\D/g, '').slice(0, CODE_LENGTH);
export const cleanText = (text: string, max: number) => text.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e]/g, '').trim().slice(0, max);

export function nameIssue(name: string): ErrorCode | null {
  if (!name) return 'name_required';
  return PATTERNS.personName.test(name) ? null : 'name_invalid';
}
export function emailIssue(email: string): ErrorCode | null {
  if (!email) return 'email_required';
  return email.length <= 254 && PATTERNS.email.test(email) ? null : 'email_invalid';
}
export const phoneIssue = (phone: string): ErrorCode | null => (!phone || PATTERNS.phone.test(phone) ? null : 'phone_invalid');
export function birthIssue(birth: string, today: IsoDate): ErrorCode | null {
  if (!birth) return 'birth_required';
  if (!isRealDate(birth) || birth >= today || ageOn(birth, today) > 120) return 'birth_invalid';
  return ageOn(birth, today) < ADULT_AGE ? 'birth_minor' : null;
}
export const codeIssue = (code: string): ErrorCode | null => (PATTERNS.code.test(code) ? null : 'code_incomplete');

export function passwordIssue(password: string, personal: string[] = []): ErrorCode | null {
  if (!password) return 'password_required';
  if ([...password].length < MIN_PASSWORD) return 'password_short';
  if (!PATTERNS.letter.test(password) || !PATTERNS.digit.test(password)) return 'password_simple';
  const lower = password.toLowerCase(), rest = COMMON.reduce((text, word) => text.replaceAll(word, ''), lower);
  if (rest.length < 5 || new Set(lower).size < 5) return 'password_simple';
  const words = personal.flatMap((text) => text.toLowerCase().split(/[\s@._-]+/)).filter((word) => word.length > 3);
  return words.some((word) => lower.includes(word) && lower.length - word.length < 6) ? 'password_personal' : null;
}

const mailName = (email: string) => cleanEmail(email).split('@')[0] ?? '';

export const cleanRegistration = (form: Registration): Registration => ({
  ...form, fullName: cleanText(form.fullName, 60), email: cleanEmail(form.email), phone: cleanPhone(form.phone),
});

export function checkRegistration(form: Registration, today: IsoDate): Issues {
  const { fullName, email, phone, birthDate, password, accepted } = cleanRegistration(form);
  return {
    fullName: nameIssue(fullName), email: emailIssue(email), phone: phoneIssue(phone),
    birthDate: birthIssue(birthDate, today), password: passwordIssue(password, [fullName, mailName(email)]), ...checkConsent(accepted),
  };
}
export const checkSignIn = (email: string, password: string): Issues => ({ email: emailIssue(cleanEmail(email)), password: password ? null : 'password_required' });
export const checkEmail = (email: string): Issues => ({ email: emailIssue(cleanEmail(email)) });
export const checkCode = (code: string): Issues => ({ code: codeIssue(cleanCode(code)) });
export const checkNewPassword = (email: string, password: string): Issues => ({ password: passwordIssue(password, [mailName(email)]) });

import { CODE_LENGTH, MIN_PASSWORD } from '../../domain/account/credentials';
import type { ErrorCode, Failure } from '../../domain/shared/result';

const TEXT: Record<ErrorCode, string> = {
  offline: 'No hay internet. Revisa tu conexión e intenta otra vez.',
  unexpected: 'Algo salió mal de nuestro lado. Intenta otra vez.',
  session_expired: 'Tu sesión venció. Entra otra vez.',
  too_many_attempts: 'Van muchos intentos seguidos.',
  too_many_emails: 'Ya te enviamos un código.',
  bad_credentials: 'El correo o la contraseña no coinciden.',
  email_unconfirmed: 'Primero confirma tu correo.',
  bad_code: 'Ese código no coincide o ya venció. Revísalo o pide otro.',
  same_password: 'Escoge una contraseña distinta a la anterior.',
  login_again: 'Por seguridad, cierra sesión, entra otra vez y vuelve a intentarlo.',
  human_unproven: 'No pudimos comprobar que eres una persona. Intenta otra vez. Si usas un bloqueador de anuncios, apágalo aquí.',
  name_required: 'Escribe tu nombre.',
  name_invalid: 'Usa solo letras, mínimo dos.',
  email_required: 'Escribe tu correo.',
  email_invalid: 'Revisa tu correo. Va así: nombre@correo.com',
  phone_invalid: 'El celular tiene 10 números y empieza por 3.',
  birth_required: 'Elige tu fecha de nacimiento.',
  birth_invalid: 'Revisa tu fecha de nacimiento.',
  birth_minor: 'Quenido es solo para mayores de 18 años.',
  privacy_required: 'Marca la casilla para darnos tu permiso.',
  password_short: `La contraseña lleva mínimo ${MIN_PASSWORD} caracteres.`,
  password_simple: 'Esa contraseña es fácil de adivinar. Mezcla palabras y números.',
  password_personal: 'No uses tu nombre ni tu correo en la contraseña.',
  password_required: 'Escribe tu contraseña.',
  password_unsaved: 'Tu correo quedó confirmado, pero no alcanzamos a guardar la contraseña. Vuelve y toca “Olvidé mi contraseña” para crearla.',
  code_incomplete: `Escribe los ${CODE_LENGTH} números.`,
  bird_required: 'Ponle nombre a tu pajarito.',
  invite_invalid: 'Ese código no sirve o ya venció. Pídele uno nuevo a tu pareja.',
  invite_locked: 'Van muchos códigos equivocados.',
  invite_own: 'Ese es tu propio código. Escribe el de tu pareja.',
  invite_incomplete: 'Escribe el código completo de tu pareja.',
  already_paired: 'Ya compartes nido con alguien.',
  nest_full: 'Este nido ya tiene a sus dos pajaritos.',
  label_required: 'Ponle un nombre.',
  label_invalid: 'Usa letras o números en el nombre.',
  amount_required: 'Escribe el valor.',
  day_required: 'Elige el día.',
  paydays_same: 'Elige dos días distintos.',
  date_future: 'Elige hoy o un día anterior.',
  plan_invalid: 'Revisa los valores del reparto.',
  plan_too_high: 'Es más de lo que entra al mes.',
  time_invalid: 'Revisa la hora.',
  saved_too_high: 'Es más que la meta.',
  over_goal: 'Es más de lo que falta para la meta.',
  note_required: 'Escribe algo bonito primero.',
  note_kept: 'Es una favorita de tu pareja, así que solo tu pareja puede quitarla.',
  already_paid: 'Ese pago ya está registrado. Quizás tu pareja lo pagó primero.',
  not_found: 'Eso ya no está. Quizás tu pareja lo quitó.',
  not_yours: 'Solo quien agregó este pago puede pasarlo a lo suyo.',
  too_many_rows: 'Llegaron al máximo que se puede guardar aquí.',
  alert_unsent: 'El aviso no salió. Espera un minuto y prueba otra vez.',
  alert_wait: 'Sale máximo uno por minuto.',
  thing_required: 'Escribe qué falta.',
  thing_listed: 'Eso ya está en la lista.',
  quantity_invalid: 'Usa letras o números en la cantidad.',
  already_bought: 'Eso ya no está en la lista. Quizás tu pareja anotó la compra primero.',
  chore_required: 'Escribe qué hay que hacer.',
  days_required: 'Escoge al menos un día.',
  partner_silent: 'Tu pareja no tiene los avisos de la racha activados. Escríbele para que entre.',
};
const FALLBACK_WAIT: Partial<Record<ErrorCode, string>> = { too_many_attempts: 'Espera unos minutos.', too_many_emails: 'Espera un minuto para pedir otro.', invite_locked: 'Espera una hora e intenta otra vez.' };

export const fieldText = (code: ErrorCode) => TEXT[code];

export function errorText({ code, retryAt }: Failure, now = Date.now()): string {
  if (!retryAt) return [TEXT[code], FALLBACK_WAIT[code]].filter(Boolean).join(' ');
  const seconds = Math.max(1, Math.ceil((retryAt - now) / 1000)), minutes = Math.ceil(seconds / 60);
  return `${TEXT[code]} Espera ${seconds < 60 ? `${seconds} segundos` : minutes === 1 ? 'un minuto' : `${minutes} minutos`}.`;
}

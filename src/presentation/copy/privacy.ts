import { ADULT_AGE, PRIVACY_VERSION, type Owner } from '../../domain/account/privacy';
import { birthText } from '../../domain/calendar/dates';

export type PrivacySection = { title: string; lines: string[] };

export const consentText = `Soy mayor de ${ADULT_AGE} años y permito que Quenido use mis datos como dice la política de privacidad.`;

export const privacySummary = [
  'Guardamos tu nombre, correo, cumpleaños y lo que anotes en la app, solo para que funcione.',
  'Tu pareja ve lo del hogar, el mercado, los oficios, las fechas, las metas, las noticas, tu ingreso mensual y si entraste hoy. Tus gastos y pagos propios, no.',
  'Los datos se guardan en Estados Unidos. No los vendemos ni hay anuncios.',
  'Puedes corregirlos o borrar tu cuenta cuando quieras, desde tu perfil.',
];

export function privacySections({ name, city, address, email, phone }: Owner): PrivacySection[] {
  const contact = [['Correo', email], ['Teléfono', phone], ['Dirección', address]].filter(([, value]) => value).map(([label, value]) => `${label}: ${value}`), write = email ? `escribe a ${email}` : 'escribe a quien administra Quenido';
  return [
    { title: 'Quién responde por tus datos', lines: [`${name || 'Quien administra Quenido'}${city ? `, en ${city}` : ''}. Atiende tus preguntas, solicitudes y reclamos.`, ...contact] },
    { title: 'Qué guardamos y para qué', lines: [
      'Nombre y correo: para crear tu cuenta, que puedas entrar y enviarte los códigos.',
      'Contraseña: se guarda transformada, de modo que nadie puede leerla.',
      `Fecha de nacimiento: para confirmar que tienes ${ADULT_AGE} años o más y poner tu cumpleaños en el calendario de los dos.`,
      'Celular: es opcional. Solo aparece en tu perfil y tu pareja no lo ve.',
      'Ingreso, gastos, pagos y metas: para hacer las cuentas del hogar y las tuyas.',
      'Fechas, noticas, oficios y lista de mercado: para compartirlos con tu pareja.',
      'El último día que abriste la app: para llevar la racha de los dos.',
      'Avisos, si los activas: la dirección técnica de tu celular, para enviártelos a su hora.',
      'Dirección de internet e intentos de entrada: para frenar robots y abusos.',
      'No vendemos tus datos, no hay anuncios y no los usamos para nada más.',
    ] },
    { title: 'Qué ve tu pareja', lines: [
      'Ve lo del hogar, el mercado aunque lo pagues con lo tuyo, los oficios, las fechas, las metas, las noticas, tu ingreso mensual, si entraste hoy a la app y el día y el mes de tu cumpleaños.',
      'No ve tus otros gastos ni tus pagos propios, tu correo, tu celular ni el año en que naciste.',
    ] },
    { title: 'Quién más los maneja', lines: [
      'Supabase guarda la base de datos, en Estados Unidos.',
      'Brevo envía los correos con los códigos.',
      'Cloudflare publica la app y revisa que quien entra no sea un robot.',
      'Apple, Google, Mozilla o Microsoft entregan los avisos. Van cifrados: no pueden leerlos.',
      'Al dar tu permiso, aceptas que tus datos se guarden y se usen así fuera de Colombia.',
      'Quien administra Quenido puede entrar al servidor para mantenerlo. No escribas aquí contraseñas ni números de cuentas o tarjetas.',
    ] },
    { title: 'Tus derechos', lines: [
      'Conocer, actualizar y corregir tus datos, sin pagar nada.',
      'Pedir prueba del permiso que diste y saber cómo se han usado tus datos.',
      'Retirar tu permiso o pedir que se borren.',
      'Presentar una queja ante la Superintendencia de Industria y Comercio.',
    ] },
    { title: 'Cómo pedirlo', lines: [
      'En Mi perfil puedes corregir tus datos y borrar tu cuenta. Sin datos la app no funciona, así que retirar el permiso es borrarla.',
      `Para lo demás, ${write} desde el correo de tu cuenta y cuenta qué necesitas.`,
      'Las consultas se responden en máximo 10 días hábiles y los reclamos en máximo 15. Si hace falta más tiempo, te decimos por qué y cuándo: hasta 5 días hábiles más para consultas y 8 para reclamos.',
    ] },
    { title: 'Cuánto tiempo los guardamos', lines: [
      'Mientras tengas tu cuenta. Al borrarla se borra lo tuyo, y lo que registraron juntos se queda con tu pareja.',
      'Las noticas que no son favoritas se borran al terminar el día. Las cuentas que nadie confirma, a los 7 días.',
      'En tu celular queda una copia de lo último que viste, para abrir rápido y sin internet. Se borra al cerrar sesión, y si pasan 7 días sin entrar ya no se muestra.',
      'Los proveedores pueden conservar un tiempo sus propios registros técnicos, como el de los correos enviados.',
    ] },
    { title: 'Menores de edad', lines: [`Quenido es solo para personas de ${ADULT_AGE} años o más.`] },
    { title: 'Si esto cambia', lines: ['Si cambia algo importante, te lo mostramos al abrir la app y te pedimos permiso otra vez.', `Esta versión rige desde el ${birthText(PRIVACY_VERSION)}, y tus datos se conservan mientras exista tu cuenta.`] },
  ];
}

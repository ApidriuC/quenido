import { expect, it } from 'vitest';
import { birthIssue } from '../../src/domain/account/credentials';
import { PRIVACY_VERSION, checkConsent, needsConsent } from '../../src/domain/account/privacy';
import { consentText, privacySections, privacySummary } from '../../src/presentation/copy/privacy';

const owner = { name: 'Ana Pérez', city: 'Bogotá, Colombia', address: 'Calle 1 # 2-3', email: 'hola@ejemplo.com', phone: '300 000 0000' };
const textOf = (who: typeof owner) => privacySections(who).flatMap(({ title, lines }) => [title, ...lines]).join('\n');

it('solo entran mayores de edad, desde el día en que cumplen', () => {
  expect(['2008-12-28', '2008-12-29', '2015-01-01', '1950-01-01'].map((day) => birthIssue(day, '2026-12-28'))).toEqual([null, 'birth_minor', 'birth_minor', null]);
});
it('pide permiso si falta o si es de una versión anterior', () => {
  expect([null, '2026-12-27', PRIVACY_VERSION, '2027-06-01'].map(needsConsent)).toEqual([true, true, false, false]);
  expect([checkConsent(false), checkConsent(true)]).toEqual([{ privacy: 'privacy_required' }, { privacy: null }]);
});
it('la política dice todo lo que tiene que decir', () => {
  const text = textOf(owner);
  for (const value of Object.values(owner)) expect(text).toContain(value);
  for (const must of [/para crear tu cuenta/, /corregir/, /Retirar tu permiso/, /prueba del permiso/, /Superintendencia de Industria y Comercio/, /10 días hábiles/, /15/, /Estados Unidos/, /rige desde el 28 de diciembre de 2026/, /mientras exista tu cuenta/, /18 años/]) expect(text).toMatch(must);
  expect(consentText).toMatch(/18 años.*permito/);
  expect(privacySummary.length).toBeLessThan(6);
});
it('sin los datos de contacto no deja huecos raros', () => {
  const text = textOf({ name: '', city: '', address: '', email: '', phone: '' });
  expect(text).not.toMatch(/undefined|null|: $|, en \.|a {2}/m);
  expect(text).toContain('Quien administra Quenido. Atiende');
});

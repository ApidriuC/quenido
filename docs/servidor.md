# Conectar y publicar

## Conectar el servidor

1. En [supabase.com](https://supabase.com) crea una cuenta con verificación en dos pasos y un proyecto. Guarda la contraseña de la base de datos en tu gestor de contraseñas.
2. En [brevo.com](https://www.brevo.com) crea una cuenta, verifica el correo que enviará los códigos y genera una clave SMTP. En «Seguridad › IP autorizadas» apaga el bloqueo solo para las claves SMTP: Supabase envía desde direcciones que cambian. El cambio puede tardar unos minutos.
3. Copia `supabase/.env.example` como `supabase/.env` y pon ahí los tres datos de Brevo.
4. En esta carpeta, uno por uno:
   - `npx supabase login`
   - `npx supabase link`
   - `npx supabase db push --remote`
   - `npx supabase config push`
   - `npx supabase functions deploy avisos --remote --use-api`
5. Copia `.env.example` como `.env.local` y pon la dirección del proyecto y la llave **pública** (`sb_publishable_…`), que están en *Project Settings › API Keys*.
6. Cierra la app y vuelve a correr `npx expo start`.
7. Cuando los dos tengan cuenta, pon `auth.enable_signup` en `false` en `supabase/config.jsonc` y repite `npx supabase config push`: nadie más podrá registrarse ni gastar los correos. No toques `auth.email.enabled`: apaga la entrada de todos, no solo los registros.

Antes de abrir la app al público hay que volver a permitir registros y sumar un control contra robots (Turnstile), porque el tope de correos es uno solo para toda la app.

La llave secreta (`sb_secret_…`) y la contraseña de la base de datos nunca van en la app, en el chat ni en el repositorio.

## Publicar la versión web

Se instala desde Safari con **Compartir** y **Agregar a inicio**, y se abre a pantalla completa, sin la barra del navegador.

- `npm run web:build`: arma la versión publicable en `dist`, con las reglas de seguridad en `dist/_headers`. Si encuentra una llave secreta o no quedó conectada al servidor, la borra y avisa.
- `npm run web:publish`: la arma y la sube a Cloudflare Pages. Queda en `https://tu-proyecto.pages.dev`. Pide haber entrado una vez con `npx wrangler login --scopes account:read user:read pages:write`; en otra cuenta, el proyecto se crea primero con `npx wrangler pages project create quenido --production-branch main --force`.
- Al volver a la app busca si hay una versión nueva y la abre sola, solo en la bienvenida o en las pestañas principales, donde no hay nada a medio llenar.
- La sesión se guarda en el navegador: en un computador prestado hay que cerrar sesión.
- Los avisos solo llegan si está agregada a la pantalla de inicio (iOS 16.4 o más nuevo). Se activan desde la tarjeta de Inicio o en Mi perfil, donde también se puede mandar uno de prueba.
- Si la publicas con otro nombre, cambia `SITE` en `supabase/functions/avisos/index.ts` y el proyecto en `web:publish`, dentro de `package.json`.

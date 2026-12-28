<p align="center">
  <img src="docs/portada.png" alt="Quenido: la plata, las fechas y los planes de los dos, en un solo nido" width="100%">
</p>

<p align="center">
  <img alt="Expo SDK 58" src="https://img.shields.io/badge/Expo-SDK_58-451031?style=for-the-badge&logo=expo&logoColor=white">
  <img alt="React Native 0.88" src="https://img.shields.io/badge/React_Native-0.88-3f7bff?style=for-the-badge&logo=react&logoColor=white">
  <img alt="TypeScript estricto" src="https://img.shields.io/badge/TypeScript-estricto-3fc39e?style=for-the-badge&logo=typescript&logoColor=white">
  <img alt="Supabase" src="https://img.shields.io/badge/Supabase-Postgres-ff6148?style=for-the-badge&logo=supabase&logoColor=white">
</p>

**Quenido** es una app para parejas que comparten casa, planes y cuentas. Cada uno tiene su pajarito, los dos comparten un nido, y ahí adentro vive todo: cuánto queda para el mes, qué vence esta semana, cuándo es la próxima cita y una notica para alegrar el día.

## 🪺 Qué hay en el nido

| | |
| --- | --- |
| 💰 **Dinero** | Un fondo del hogar para los dos y un espacio privado para cada uno. Pagos del mes, ingresos extra e historial. |
| ⚖️ **Reparto** | Mitad y mitad, según lo que gana cada quien o como lo acuerden. Con ingreso mensual o por quincenas. |
| 📅 **Fechas** | Calendario con citas, cumpleaños, aniversario, pagos y día de pago. |
| 🥚 **Metas** | Huevitos que crecen con cada aporte y dicen cuánto poner al mes para llegar. |
| 💌 **Noticas** | Mensajes que se despegan al terminar el día. Las favoritas se quedan. |
| 🔔 **Avisos** | Antes de cada pago, cita y fecha especial. Nunca muestran cifras en la pantalla bloqueada. |

<p align="center">
  <img src="docs/pantallas.png" alt="Pantallas de bienvenida, dinero, fechas y noticas" width="100%">
</p>

## 🚀 Pruébala en un minuto

```bash
npm install
npx expo start
```

Sin configurar nada, abre en **modo de práctica**: no usa servidor y los datos se borran al cerrar. En la bienvenida, toca **Ver la app con un ejemplo** para entrar a un nido ya armado.

Para usarla de verdad, sigue la guía para [conectar el servidor y publicarla](docs/servidor.md). Funciona con los planes gratis de Supabase, Brevo y Cloudflare Pages.

## 🧱 Cómo está armada

```mermaid
flowchart LR
  P["🎨 Presentación<br>pantallas y dibujos"] --> A["🧭 Aplicación<br>qué se puede hacer"]
  I["🔌 Infraestructura<br>Supabase, avisos, llavero"] --> A
  A --> D["💎 Dominio<br>reglas puras"]
  C["🧩 Composición"] -.conecta.-> P & A & I
```

| Capa | Carpeta | Qué hace |
| --- | --- | --- |
| Dominio | `src/domain` | Dinero, reparto, fechas, metas, noticas y contraseñas. No depende de nadie. |
| Aplicación | `src/application` | Qué puede hacer una persona y con qué límites. |
| Infraestructura | `src/infrastructure` | Supabase, almacenamiento seguro, avisos y modo de práctica. |
| Presentación | `src/presentation`, `src/app` | Pantallas, dibujos y textos. |
| Composición | `src/composition` | El único lugar donde se conectan todas. |

`npm run lint` falla si una capa usa algo que no le toca. Los pajaritos, los huevitos y los paisajes están dibujados en código, sin imágenes.

## 🔒 Seguridad

- **Cada nido es privado.** Los permisos viven en la base de datos, fila por fila: aunque alguien modifique la app, solo puede ver su propio nido.
- **Lo mío es mío.** La pareja no ve los movimientos ni los pagos personales.
- **Con límites.** Hay topes de solicitudes, de códigos equivocados y de filas por nido.
- **Avisos cifrados.** Van cerrados con la llave de cada celular, según el estándar RFC 8291.
- **La web solo corre su propio código**, y no se deja publicar si encuentra una llave secreta adentro.
- **Los ataques son pruebas.** `tests/security` intenta leer nidos ajenos, adivinar códigos y colar datos falsos contra una base de datos de verdad.

## 🛠️ Comandos

| Comando | Qué hace |
| --- | --- |
| `npx expo start` | Abre la app para trabajar en ella. |
| `npm run check` | Revisa tipos y capas, y corre todas las pruebas. |
| `npm run web:build` | Arma la versión web en `dist`. |
| `npm run web:publish` | La arma y la sube a Cloudflare Pages. |
| `npm run launch-image` | Vuelve a dibujar la imagen que se ve al abrir la app. |

## 📖 Para saber más

- [Cómo piensa Quenido](docs/reglas.md): cómo se cuentan los saldos, cuándo sale cada aviso y qué ve cada quien.
- [Conectar y publicar](docs/servidor.md): las cuentas, las llaves y los pasos, uno por uno.

<p align="center"><br><img src="assets/icon.png" alt="Dos pajaritos que forman un corazón" width="72"><br><sub>Hecha con amor en Colombia 🇨🇴</sub></p>

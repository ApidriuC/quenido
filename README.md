<p align="center">
  <a href="https://quenido.pages.dev"><img src="docs/portada.png" alt="Quenido: la plata, las fechas y los planes de los dos, en un solo nido" width="100%"></a>
</p>

<p align="center">
  <a href="https://quenido.pages.dev"><img alt="Abrir Quenido" src="https://img.shields.io/badge/ABRIR_QUENIDO-quenido.pages.dev-2a50f0?style=for-the-badge&labelColor=451031"></a>
  <img alt="Gratis" src="https://img.shields.io/badge/Gratis-ffd63d?style=for-the-badge">
  <img alt="iPhone, Android y computador" src="https://img.shields.io/badge/iPhone_·_Android_·_computador-ff6148?style=for-the-badge">
</p>

**Quenido** es una app para parejas que comparten casa, planes y cuentas. Cada uno tiene su pajarito, los dos comparten un nido, y ahí adentro vive todo: cuánto queda para el mes, qué falta en la nevera, a quién le toca cocinar, cuándo es la próxima cita y una notica para alegrar el día.

## 🪺 Qué hay en el nido

| | |
| --- | --- |
| 💰 **Dinero** | Un fondo del hogar para los dos y un espacio privado para cada uno. Pagos del mes, ingresos extra e historial. |
| ⚖️ **Reparto** | Mitad y mitad, según lo que gana cada quien o como lo acuerden. Con ingreso mensual o por quincenas. |
| 🛒 **Mercado** | Una lista para los dos, ordenada por pasillos, y cuánto llevan gastado en el mes. |
| 🧹 **Oficios** | Quién cocina, quién lava y quién saca la basura. Los turnos se reparten solos y se pueden cambiar con un toque. |
| 🔥 **Racha y nido** | Cada día que entran los dos, la racha sube. Con ella, los pagos a tiempo y las metas ganan adornos para su nido. |
| 📖 **Resumen del mes** | Cada mes, en qué se les fue la plata, cómo les fue frente al anterior y cuánto ahorraron, contado con dibujitos. |
| 📅 **Fechas** | Calendario con citas, cumpleaños, aniversario, pagos y día de pago. |
| 🥚 **Metas** | Huevitos que crecen con cada aporte y dicen cuánto poner al mes para llegar. |
| 💌 **Noticas** | Mensajes que se despegan al terminar el día. Las favoritas se quedan. |
| 🔔 **Avisos** | Antes de cada pago, cita y fecha especial, cuando te toca un oficio, cuando te dejan una notica y cuando la racha se va a apagar. En la pantalla bloqueada nunca se ven cifras ni lo que dice la notica. |

<p align="center">
  <img src="docs/pantallas.png" alt="Pantallas de dinero, mercado, oficios, resumen del mes, fechas, metas, noticas y nuestro nido" width="100%">
</p>

## 📲 Instálala

No está en las tiendas: se instala desde el navegador en menos de un minuto y queda con su ícono, a pantalla completa.

**En iPhone** (iOS 16.4 o más nuevo)

1. Abre **[quenido.pages.dev](https://quenido.pages.dev)** en Safari.
2. Toca **Compartir** y luego **Agregar a inicio**.
3. Ábrela siempre desde el ícono: así llegan los avisos.

**En Android**

1. Abre **[quenido.pages.dev](https://quenido.pages.dev)** en Chrome.
2. Toca el menú **⋮** y luego **Agregar a la pantalla principal** o **Instalar app**.

**En el computador** se usa directo en [quenido.pages.dev](https://quenido.pages.dev), con la misma cuenta. No hay que instalar nada.

<p align="center">
  <img src="docs/computador.png" alt="Quenido en el computador y en el celular" width="100%">
</p>

## 🐣 Primeros pasos

1. **Crea tu cuenta.** Te llega un código de 6 números al correo; si no lo ves, mira en spam.
2. **Ponle nombre y color a tu pajarito.**
3. **Invita a tu pareja** con el código del nido. Sirve una sola vez y vence en 24 horas.
4. **Armen el fondo del hogar:** cuánto dejan para la casa y cómo se reparten lo que sobra. Es opcional: sin fondo, cada quien lleva lo suyo.
5. **Activen los avisos**, cada uno en su celular.

## 💬 Preguntas

**¿Mi pareja ve todo?** Ve lo del hogar, el mercado, los oficios, las fechas, las metas y las noticas. También tu ingreso mensual, porque con él se calcula el reparto, y si entraste hoy, por la racha. Tus otros gastos y pagos personales no. De tu cumpleaños ve el día y el mes, nunca el año.

**¿Se apaga la racha si un día no entramos?** No de una: tienen 2 descansos al mes. Y aunque se apague, los adornos que ganaron se quedan.

**¿Quién la puede usar?** Personas de 18 años o más. Es gratis.

**¿Funciona sin internet?** Abre y muestra lo último que viste, pero para anotar algo necesita conexión.

**¿Cómo se actualiza?** Sola, al volver a abrirla.

**¿Cómo se cuentan los saldos y cuándo sale cada aviso?** Está explicado en [Cómo piensa Quenido](docs/reglas.md).

**¿Puedo borrar mi cuenta?** Sí, en *Perfil › Borrar mi cuenta*.

**¿Algo falla?** Cuéntalo en [Issues](https://github.com/ApidriuC/quenido/issues). Es un espacio público: no pongas datos personales, códigos ni capturas con tu plata.

## 🔒 Seguridad

- **Cada nido es privado.** Los permisos viven en la base de datos, fila por fila: aunque alguien modifique la app, solo puede ver su propio nido.
- **Lo mío es mío.** La pareja no ve los movimientos ni los pagos personales, salvo las compras del mercado.
- **Lo que queda en tu celular.** Una copia de lo último que viste, para abrir rápido. Se borra al cerrar sesión, y si pasan 7 días sin entrar ya no se muestra.
- **Con límites.** Hay topes de solicitudes, de códigos equivocados y de filas por nido.
- **Sin robots.** Crear una cuenta, entrar o pedir un código exige una prueba de Cloudflare Turnstile, que casi nunca pide tocar nada. La revisa el servidor.
- **Avisos cifrados.** Van cerrados con la llave de cada celular, según el estándar RFC 8291.
- **Sin anuncios ni rastreadores.** La página solo corre su propio código y el control contra robots de Cloudflare, y solo habla con el servidor de Quenido y con ese control.
- **Los ataques son pruebas.** Más de 300 pruebas automáticas; varias intentan leer nidos ajenos, aceptar permisos por otra persona, adivinar códigos y colar datos falsos.
- **Con tu permiso.** Al crear la cuenta aceptas la [política de privacidad](https://quenido.pages.dev/privacy): qué se guarda, para qué, qué ve tu pareja y cómo borrarlo.

Los datos se guardan en Supabase, en Estados Unidos. Como en casi cualquier app, quien administra el servidor podría consultarlos: no guardes aquí contraseñas ni números de cuentas o tarjetas.

## 🧱 Cómo está hecha

<p>
  <img alt="Expo SDK 58" src="https://img.shields.io/badge/Expo-SDK_58-451031?style=for-the-badge&logo=expo&logoColor=white">
  <img alt="React Native 0.88" src="https://img.shields.io/badge/React_Native-0.88-3f7bff?style=for-the-badge&logo=react&logoColor=white">
  <img alt="TypeScript estricto" src="https://img.shields.io/badge/TypeScript-estricto-3fc39e?style=for-the-badge&logo=typescript&logoColor=white">
  <img alt="Supabase" src="https://img.shields.io/badge/Supabase-Postgres-ff6148?style=for-the-badge&logo=supabase&logoColor=white">
</p>

Está armada por capas: las reglas de la plata y las fechas no saben nada de pantallas ni de servidores, así que se prueban solas.

```mermaid
flowchart LR
  P["🎨 Presentación<br>pantallas y dibujos"] --> A["🧭 Aplicación<br>qué se puede hacer"]
  I["🔌 Infraestructura<br>Supabase, avisos, llavero"] --> A
  A --> D["💎 Dominio<br>reglas puras"]
  C["🧩 Composición"] -.conecta.-> P & A & I
```

| Capa | Carpeta | Qué hace |
| --- | --- | --- |
| Dominio | `src/domain` | Dinero, reparto, mercado, oficios, racha, fechas, metas, noticas y contraseñas. No depende de nadie. |
| Aplicación | `src/application` | Qué puede hacer una persona y con qué límites. |
| Infraestructura | `src/infrastructure` | Supabase, almacenamiento seguro y avisos. |
| Presentación | `src/presentation`, `src/app` | Pantallas, dibujos y textos. |
| Composición | `src/composition` | El único lugar donde se conectan todas. |

Si una capa usa algo que no le toca, la revisión automática falla. Los pajaritos, los huevitos y los paisajes están dibujados en código.

**El camino de un aviso**

```mermaid
sequenceDiagram
  participant T as 📱 Tu celular
  participant S as 🗄️ Servidor de Quenido
  participant A as 🔔 Apple o Google
  T->>S: Guarda los próximos avisos, sin cifras
  loop Cada minuto
    S->>S: ¿Hay alguno para esta hora?
  end
  S->>A: Lo manda cifrado
  A->>T: Lo entrega sin poder leerlo
```

Los de las noticas, los oficios y la racha los arma el servidor en el momento, para que lleguen aunque no hayas abierto la app ese día.

## © Derechos

Usar la app es gratis. El código está a la vista para que se pueda conocer cómo funciona, pero **no es de uso libre**. No se permite copiarlo, modificarlo ni publicar otra versión, completa o por partes, sin permiso escrito. El nombre, el ícono y los dibujos también están reservados. Los detalles están en [LICENSE](LICENSE).

<p align="center"><br><a href="https://quenido.pages.dev"><img src="assets/icon.png" alt="Dos pajaritos que forman un corazón" width="72"></a><br><sub>Hecha con amor en Colombia 🇨🇴</sub></p>

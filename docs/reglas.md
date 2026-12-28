# Cómo piensa Quenido

## La plata

- El fondo del mes es lo que se deja para el hogar más los ingresos extra, menos lo que salió de él. Lo mío es mi parte del sobrante, con la misma cuenta.
- Lo que sobra al cerrar el mes pasa al siguiente, en el fondo y en lo mío. Si se pasaron, el mes siguiente arranca con menos. Lo calcula el servidor con el reparto que tenía cada mes, así que cambiar el reparto hoy no altera los meses anteriores, pero corregir un movimiento viejo sí ajusta el saldo.
- Se cuenta desde el primer mes en que entró plata.
- *Por pagar* y *Quedaría libre* solo cuentan lo que vence este mes o ya venció. Lo del mes siguiente se ve en la lista, pero no se descuenta.
- Un pago vencido sigue en la lista hasta que se registra.
- *Pagos del hogar* salen del fondo y los ven los dos. *Mis pagos* salen de lo mío.
- Lo propio es privado: la pareja no ve esos movimientos ni esos pagos.

## Fechas, metas y noticas

- Un *evento* pasa una vez y puede tener hora. Una *fecha especial* se repite y dura todo el día; si cae el 31 y el mes es más corto, se celebra el último día.
- El día de pago puede ser uno o dos al mes. El ingreso siempre es el del mes completo: por quincenas, el calendario muestra la mitad en cada una.
- El calendario muestra los cumpleaños de los dos, los pagos y el día de pago de quien lo mira. De la pareja solo se comparten el día y el mes del cumpleaños, nunca el año.
- Al enlazarse, la app pide la fecha de aniversario. Hay una sola por nido: si los dos la escriben, queda la primera. Al desenlazarse se borra.
- Poner plata en un huevito es un movimiento: se escoge si sale del fondo o de lo mío, se descuenta de ahí y queda en el historial. Editarlo o quitarlo ajusta el huevito.
- Lo que sale del fondo gasta primero lo separado en *Para ahorrar*; solo si no alcanza, toca la plata del hogar. Lo de ahorrar que no se pone pasa al otro mes.
- Un aporte de lo mío es privado: la pareja ve crecer el huevito, pero no el movimiento.
- Quitar un huevito no devuelve la plata. Para devolverla hay que quitar antes sus aportes.
- En la app del iPhone, los recordatorios los programa cada celular. En la web los guarda el servidor, y la función `supabase/functions/avisos` los manda a su hora, cifrados para que solo los lea ese celular. Pagos: 3 días antes, el día que vence y al otro día. Citas: un día y 2 horas antes; sin hora, el día antes y ese día. Cumpleaños y aniversario: una semana antes y ese día. Huevitos: 3 días antes de acabar el mes, si falta la cuota. Los que no dependen de una cita llegan a las 8:00 a. m.
- Se actualizan al abrir la app. Si la pareja paga algo y el otro no la ha abierto, le puede llegar el aviso de un pago ya hecho.
- El iPhone guarda máximo 64 avisos por app: se programan los 60 más cercanos.
- Los avisos salen en la pantalla bloqueada, así que no llevan cifras y los pagos propios van sin nombre. Al cerrar sesión se borran.
- Las noticas se despegan al cambiar el día. Las favoritas se quedan, y solo las quita quien las puso.

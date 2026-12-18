# Ranking de REM Arcade

1. Confirmá en Supabase que el proyecto esté activo y que la URL y la clave pública coincidan con `supabase-config.js`. Nunca uses una clave de servicio en el navegador.
2. Si partís de cero, ejecutá `supabase/schema.sql` una sola vez para crear el esquema base. Si ya existe `score_submissions`, omití este paso.
3. En SQL Editor ejecutá completo `supabase/arcade-v2.sql`. Es repetible. Conserva el historial anterior, pero cierra las inserciones directas e inicia una tabla nueva para no mezclar puntajes inválidos. No vuelvas a aplicar el esquema anterior sobre la migración.
4. Abrí un juego en una pestaña nueva, terminá la partida y guardá tu marca. Comprobá el resultado en `arcade_best_scores` y `arcade_month`. El mes cambia según America/Montevideo. Si falla la conexión, la mejor marca queda en ese navegador; no se sincroniza automáticamente.

## Reglas

Pong guarda solo los tantos propios; Connect 4 y 3 en raya dan 3 por victoria, 1 por empate y 0 por derrota. Memory ordena por menos intentos y Color Rush por menos milisegundos. Para el total mensual se usa la parte entera de 10000/intentos y 100000/ms respectivamente, con mínimo de un punto. Los demás juegos suman su mejor puntaje del mes. Math Sprint suma solo respuestas correctas al primer intento. Simon cuenta rondas completas.

`arcade_start` emite un identificador aleatorio al empezar. `arcade_finish` bloquea la fila, verifica el plazo de cuatro horas, nombre, rango y condiciones específicas del juego y admite un solo resultado por identificador. Los identificadores no aparecen en las vistas públicas. Las sesiones vencidas sin resultado se limpian al iniciar una nueva.

Estas medidas reducen errores y reenvíos, pero no certifican partidas: los nombres no son cuentas y el servidor no reproduce los movimientos. Para competir por premios, agregá usuarios autenticados, límites de solicitudes y validación de jugadas en el servidor.

`npm run test:ranking` ejecuta la migración dos veces y comprueba los permisos y las reglas en PostgreSQL local (PGlite), sin escribir en Supabase.

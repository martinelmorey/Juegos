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

## Fase 3 · Identidad y progreso (activación opcional)

La app funciona como invitado sin migrar. Para activar las cuentas:

1. Primero probar en un proyecto de desarrollo con Supabase Auth. Respaldar la base antes de migrar producción. Aplicar `supabase/accounts.sql` después de `arcade-v2.sql`. Es repetible. **No volver a aplicar arcade-v2 después**: reemplazaría las vistas que ahora incluyen `player_ref`. Los registros anteriores siguen siendo invitados. La cuenta se determina con `auth.uid()`, nunca por el nombre. Borrar un usuario elimina sus partidas vinculadas por cascada.
2. En Authentication → URL Configuration definir Site URL y permitir exactamente la URL HTTPS del sitio terminada en `/mi-arcade/` para cada entorno. Activar Email con plantilla de enlace de acceso (`{{ .ConfirmationURL }}`) y proveedor SMTP para producción. El flujo PKCE requiere abrir el enlace en el navegador que lo pidió. Probar primero con dos cuentas controladas.
3. Para Google, crear un cliente web de OAuth con el callback de Supabase que muestra Authentication → Providers → Google. Configurar allí ID y secreto, **nunca en este repositorio**. `supabase-config.js` solo lleva URL y clave pública. Cambiar `accounts` a `true` tras migrar y `google` a `true` únicamente si está configurado. Sin Google se puede usar solo correo. Desactivar opciones para pausar nuevos accesos; cerrar las sesiones existentes en Supabase si es necesario. No eliminar tablas para revertir la interfaz.
4. `npm ci && npm run build:auth` regenera el módulo estático `vendor/auth.js` a partir de `@supabase/auth-js`. Conservar `vendor/auth-LICENSE.txt`. Verificar en preview el correo, el retorno de Google, la sincronización en otro dispositivo, el cierre de sesión y que desactivar la tarjeta revoca el enlace. No usar secretos de servicio desde el cliente.

### Progreso y privacidad

El invitado gana 20 XP al terminar y la cuenta gana 20 XP por resultado aceptado en el ranking. Cada 100 XP se sube un nivel. No se transfieren partidas locales ni se suman XP al ranking. Se muestran las últimas 20 partidas. La cuenta sincroniza avatar, alias, nivel, historial y récords. Favoritos y recientes son del dispositivo. El progreso de invitado es local, no se atribuye a cuentas. Los alias y resultados publicados siguen en el ranking junto a una referencia opaca por cuenta (no es el identificador de Auth). La tarjeta compartida solo expone alias, avatar y número de partidas; es privada por defecto. Un enlace ya compartido vuelve a funcionar si se reactiva. No se publica el correo.

`npm run test:ranking` comprueba invitados y cuentas en PGlite. `node --test tests/visual/accounts.cjs` usa Chromium, el SDK empaquetado, sesiones de prueba y una base aislada; no verifica los proveedores externos ni envía correos reales.

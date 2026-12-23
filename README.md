# REM Arcade

Catálogo de 16 juegos para navegador, con filtros, selección al azar y mejores marcas locales. La portada y las rutas se sirven como archivos estáticos, sin compilación. Para jugar localmente, ejecutá `python3 -m http.server 8000 --bind 127.0.0.1` y abrí http://127.0.0.1:8000/ (no `file://`, porque Rem Runner usa módulos).

- `catalog.js` y `catalog.css`: portada y categorías.
- `arcade.js`: pantalla compartida, controles, reinicio y reglas auxiliares.
- `games/motion.js`: Snake, Pong, Breakout y Astro Dodge.
- `games/boards.js`: Memory, 2048, 3 en raya y Connect 4.
- `games/quick.js`: Whack-a-Pixel, Simon Pulse, Piedra, papel o tijera, Math Sprint y Color Rush.
- `games/adventure.js`: Cofre Rush. Tetris y Rem Runner usan sus propias carpetas.
- `clock.js`: simulación a paso fijo para Pong, Breakout y Rem Runner.
- `scores.js` y `leaderboard.js`: resultados numéricos, récords locales y ranking. Ver [configuración de Supabase](SUPABASE_SETUP.md).

## Pruebas

Con Node 22 o posterior: `npm ci`, `npx playwright install chromium` y `npm test`. La suite incluye PostgreSQL local en memoria, controles, resultados, rutas, diseño y geometría táctil. Las capturas de `npm run test:layout` quedan en `tests/artifacts/current/`. Las pruebas no necesitan acceso a producción.

## Publicación

En Vercel usá la raíz del repositorio como sitio estático. Ya no hay redirecciones de mantenimiento. Revisá la vigencia de los cupones de Cofre Rush y Rem Runner antes de promocionarlos. Los códigos que se muestran en el navegador no son secretos ni comprobantes de compra.

### Experiencia de jugador

Inicio y Mi Arcade comparten el reto del día de Montevideo. Completar una partida inicia o mantiene la racha, aunque no se guarde en el ranking. El invitado recibe 20 XP por partida, 50 por cumplir el reto una vez al día y 30 cada tres días consecutivos. Cada 100 XP se sube de nivel. Los días sin jugar interrumpen la racha, no borran el máximo ni los XP.

Los bonus son locales y no retroactivos. No modifican las marcas competitivas ni los XP de cuentas sincronizadas. Al limpiar el almacenamiento del navegador se pierde el progreso local.

Compartir abre WhatsApp con un texto editable y un enlace `/?duelo=memory&marca=16` (ejemplo). El objetivo es igualar o mejorar la marca, usando menos intentos en Memory y menos milisegundos en Color Rush. Los enlaces no incluyen el alias, no certifican la marca y no publican resultados.

### Copa semanal y skins

En Inicio, el acceso a la copa lleva a Mi Arcade → Mis skins. Cada lunes a las 00:00 de Montevideo rota la selección de tres juegos entre Retro, Ingenio, Relámpago y Aventura. Terminá una partida en cada uno, sin mínimo de puntos ni publicación en el ranking. Las repeticiones no cuentan dos veces. Al cambiar de semana se conserva la colección de insignias, no el avance parcial.

Snake, Pong, Tetris y Cofre Rush se personalizan por separado. Clásica está disponible de entrada; Glaciar y Solar se habilitan en los niveles 2 y 3. La primera copa desbloquea Prisma para los cuatro. Las elecciones se aplican al abrir el juego, son locales a este navegador y perfil, y no cambian física, XP ni resultados. No hay clasificación pública de copas.

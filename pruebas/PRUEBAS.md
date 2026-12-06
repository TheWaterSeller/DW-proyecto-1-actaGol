# Pruebas de ActaGol (Entrega 3)

Registro reproducible de las pruebas de CRUD, entrada inválida, acceso restringido y persistencia.

- **Versión probada (commit):** _completar con `git rev-parse --short HEAD`_
- **URL probada:** _http://localhost:3000 o la URL HTTPS publicada_
- **Fecha:** _completar_

## Flujo y alcance evaluado

- **Entidad CRUD principal:** `Evento` (gol, amarilla, roja) de un `Partido`.
- **Flujo:** iniciar sesión → abrir el partido programado → iniciarlo → registrar eventos → cerrar el encuentro → ver el acta con marcador y tarjetas.
- **Roles:** `arbitro` (registra eventos), `coordinador` (programa partidos), `admin` (elimina partidos).
- **Reglas de negocio:** solo se registran eventos en un partido `en-curso`; el jugador debe pertenecer al plantel; un jugador expulsado no recibe más eventos; un partido finalizado no se reabre.
- **Datos de equipos y competiciones:** catálogo fijo en el frontend (`data/datos.js`), que se copia dentro del partido al crearlo. No son una colección aparte.

## Precondiciones

1. API en marcha y conectada a Atlas (`npm start` en `backend/`).
2. Usuarios creados con `npm run crear-usuario`: `admin@`, `arbitro@` y `coordinador@actagol.cl`.
3. Clave de los usuarios en la variable `PRUEBA_PASSWORD` (no se escribe en el repositorio).
4. No vaciar la base ni volver a sembrar datos entre las dos fases.

## Cómo repetirlas

Desde `backend/`, con Node 22.12 o superior:

```bash
# Local
PRUEBA_PASSWORD='<clave>' node ../pruebas/pruebas-api.mjs antes
# Detener Express (Ctrl+C) y volver a iniciarlo con: npm start
PRUEBA_PASSWORD='<clave>' node ../pruebas/pruebas-api.mjs despues

# Contra la URL publicada
PRUEBA_PASSWORD='<clave>' BASE_URL=https://TU-URL APP_ORIGIN=https://TU-URL node ../pruebas/pruebas-api.mjs antes
```

En PowerShell: `$env:PRUEBA_PASSWORD='<clave>'; node ..\pruebas\pruebas-api.mjs antes`.

Cada ejecución crea `pruebas/resultados-<fase>-<fecha>.md` con esperado, obtenido, resultado y commit. Ese archivo es la evidencia. El límite de login es de 10 intentos por 15 minutos: el script usa 4 en `antes` y 2 en `despues`.

## Casos automáticos

| ID | Criterio | Caso | Esperado |
|---|---|---|---|
| A1 | 3.2 / 3.3 | `GET /api/partidos` sin sesión | 401 |
| A2 | 3.2 | Login con clave incorrecta | 401 |
| A3 | 3.1 / 3.2 | Login válido; la respuesta no incluye el hash | 200 |
| A4 | 3.2 | `GET /api/me` identifica al usuario | 200 |
| A5, A7, A8 | 3.3 | Rol sin permiso (árbitro crea o elimina partido; coordinador registra evento) | 403, sin cambios |
| A6 | 3.3 | Escritura sin cabecera `Origin` | 403, sin cambios |
| B1 a B3 | 1.1 / 1.2 | Crear partido, leerlo por `_id`, iniciarlo | 201, 200, 200 |
| B4 a B9 | 1.1 / 1.2 | Crear, listar, actualizar y eliminar un evento; el eliminado da 404 | 201, 200, 200, 204 sin cuerpo, 404 |
| C1 a C6 | 1.3 | Minuto vacío, fuera de rango o no entero; dorsal fuera del plantel; tipo y lado inexistentes | 400 y la cantidad de eventos no cambia |
| C7, C8 | 1.3 / 2.3 | Registrar roja; el jugador expulsado ya no recibe eventos | 201, luego 400 |
| C9, C10 | 1.1 / 2.3 | `_id` con formato inválido; `_id` válido inexistente | 400, 404 |
| C11, C12 | 1.3 | Partido con dorsales repetidos; fecha mal formada | 400 y no se guarda nada |
| C13 a C15 | 1.3 | Reabrir partido finalizado; evento en partido finalizado; limpieza | 400, 400, 204 |
| P1, P2 | 2.2 | Tras reiniciar Express: mismo `_id` y mismos valores del partido y de sus eventos | 200 |
| P3 a P5 | 1.2 / 2.3 | Admin elimina el partido; 404 posterior; eventos eliminados en cascada | 204, 404, `[]` |
| P6, P7 | 3.2 | Logout y reutilización de la cookie anterior | 204, 401 |

## Casos manuales (navegador)

Anota para cada caso: resultado, fecha, versión y captura o nota.

| ID | Criterio | Caso | Esperado | Obtenido | Evidencia |
|---|---|---|---|---|---|
| M1 | 4.1 | Flujo completo en la app: login, iniciar partido, registrar evento, cerrar, ver acta | El acta muestra marcador, tarjetas e incidencias | | |
| M2 | 4.2 | Recargar la página con sesión iniciada | Sigue dentro de la app (`/api/me`) | | |
| M3 | 4.2 | Detener la API y recargar | Mensaje de error con botón "Reintentar" | | |
| M4 | 4.2 | Base sin partidos | Mensaje de lista vacía | | |
| M5 | 4.2 | Borrar la cookie `sid` y realizar una acción | Vuelve al login | | |
| M6 | 4.3 | Flujo completo a 390 px de ancho | Se completa; las acciones de cada partido se ven sin scroll lateral | | |
| M7 | 4.3 | Flujo completo a 1366 px de ancho | Se completa | | |
| M8 | 4.3 | Recorrer con Tab y Shift+Tab | Foco visible; todos los controles alcanzables | | |
| M9 | 5.1 | Abrir la URL HTTPS desde otro navegador o dispositivo y completar el flujo | Funciona contra Express y Atlas publicados | | |

## Fallos conocidos y pendientes

_Completar con lo que falle o no esté implementado, indicando versión. Ejemplos a considerar:_

- No hay pantalla para editar un evento; el `PATCH /api/eventos/:id` se prueba directo contra la API (caso B6).
- Cualquier árbitro puede editar eventos de cualquier partido; la designación por árbitro no se asocia a un usuario.

## Registro de ejecuciones

| Fecha | Commit | URL | Fase | Resultado | Archivo de evidencia |
|---|---|---|---|---|---|
| | | | antes | | |
| | | | después | | |

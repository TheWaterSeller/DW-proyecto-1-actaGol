# Resultados de pruebas — fase antes

- Fecha: 2026-12-06T02:46:57.723Z
- API probada: http://localhost:3000
- Versión (commit): 54d9790
- Resultado: 33 de 33 casos correctos

| ID | Caso | Esperado | Obtenido | Resultado | Evidencia / nota |
|---|---|---|---|---|---|
| A1 | GET /api/partidos sin sesión | HTTP 401 | HTTP 401 | OK |  |
| A2 | Login con clave incorrecta | HTTP 401 | HTTP 401 | OK |  |
| A3 | Login válido (árbitro) sin exponer el hash | HTTP 200 | HTTP 200 | OK |  |
| A4 | GET /api/me devuelve la identidad | HTTP 200 | HTTP 200 | OK |  |
| A5 | Árbitro no puede crear partidos (rol) | HTTP 403 | HTTP 403 | OK | partidos 1 |
| A6 | Escritura sin cabecera Origin | HTTP 403 | HTTP 403 | OK | partidos 1→1 |
| B1 | Coordinador crea partido | HTTP 201 | HTTP 201 | OK |  |
| A7 | Coordinador no puede registrar eventos (rol) | HTTP 403 | HTTP 403 | OK |  |
| A8 | Árbitro no puede eliminar partidos (rol) | HTTP 403 | HTTP 403 | OK | el partido sigue existiendo |
| B2 | GET del partido por _id | HTTP 200 | HTTP 200 | OK |  |
| B3 | Iniciar partido (PATCH estado) | HTTP 200 | HTTP 200 | OK |  |
| B4 | Crear evento (gol local #1) | HTTP 201 | HTTP 201 | OK |  |
| B5 | Listar eventos del partido | HTTP 200 | HTTP 200 | OK |  |
| B6 | Actualizar evento (minuto y observación) | HTTP 200 | HTTP 200 | OK |  |
| B7 | Crear segundo evento (amarilla visita #2) | HTTP 201 | HTTP 201 | OK |  |
| B8 | Eliminar evento: 204 sin cuerpo | HTTP 204 | HTTP 204 | OK |  |
| B9 | El evento eliminado ya no existe | HTTP 404 | HTTP 404 | OK |  |
| C1 | Minuto vacío | HTTP 400 | HTTP 400 | OK | eventos 2→2 |
| C2 | Minuto fuera de rango (130) | HTTP 400 | HTTP 400 | OK | eventos 2→2 |
| C3 | Minuto no entero (12.5) | HTTP 400 | HTTP 400 | OK | eventos 2→2 |
| C4 | Dorsal que no está en el plantel (99) | HTTP 400 | HTTP 400 | OK | eventos 2→2 |
| C5 | Tipo inexistente | HTTP 400 | HTTP 400 | OK | eventos 2→2 |
| C6 | Lado inexistente | HTTP 400 | HTTP 400 | OK | eventos 2→2 |
| C7 | Registrar roja a visita #3 | HTTP 201 | HTTP 201 | OK |  |
| C8 | Jugador expulsado no recibe más eventos | HTTP 400 | HTTP 400 | OK | eventos 3→3 |
| C9 | ID con formato inválido | HTTP 400 | HTTP 400 | OK |  |
| C10 | ID válido que no existe | HTTP 404 | HTTP 404 | OK |  |
| C11 | Partido con dorsales repetidos | HTTP 400 | HTTP 400 | OK | partidos 2 |
| C11b | …y no se guardó nada | 2 partidos | 2 partidos | OK |  |
| C12 | Partido con fecha de formato inválido | HTTP 400 | HTTP 400 | OK |  |
| C13 | No se reabre un partido finalizado | HTTP 400 | HTTP 400 | OK | el estado sigue finalizado |
| C14 | No se registran eventos en partido finalizado | HTTP 400 | HTTP 400 | OK |  |
| C15 | Limpieza: admin elimina el partido auxiliar | HTTP 204 | HTTP 204 | OK |  |

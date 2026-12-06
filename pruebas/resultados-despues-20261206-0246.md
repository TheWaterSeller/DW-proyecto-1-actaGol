# Resultados de pruebas — fase despues

- Fecha: 2026-12-06T02:46:06.885Z
- API probada: http://localhost:3000
- Versión (commit): 54d9790
- Resultado: 7 de 7 casos correctos

| ID | Caso | Esperado | Obtenido | Resultado | Evidencia / nota |
|---|---|---|---|---|---|
| P1 | Tras reiniciar Express: mismo partido (_id, cancha, estado) | HTTP 200 | HTTP 200 | OK | _id 6b14cc59f49414979a48f03d |
| P2 | Tras reiniciar: los eventos conservan _id y valores | HTTP 200 | HTTP 200 | OK | 3 eventos |
| P3 | Admin elimina el partido: 204 sin cuerpo | HTTP 204 | HTTP 204 | OK |  |
| P4 | El partido eliminado devuelve 404 | HTTP 404 | HTTP 404 | OK |  |
| P5 | Sus eventos se eliminaron en cascada | HTTP 200 | HTTP 200 | OK |  |
| P6 | Logout: 204 sin cuerpo | HTTP 204 | HTTP 204 | OK |  |
| P7 | La cookie anterior ya no da acceso | HTTP 401 | HTTP 401 | OK |  |

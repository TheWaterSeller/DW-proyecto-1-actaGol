# ActaGol

Plataforma web para el registro arbitral de partidos (CIT2308 · Entrega 3).

Stack alineado al material del curso: **React + Vite**, **Express**, **MongoDB + Mongoose**, autenticación por **sesión y cookie**.

## Requisitos

- Node.js 22.12 o superior
- Cuenta MongoDB Atlas (o MongoDB local)

## Arranque local

### 1. Backend

```powershell
cd backend
copy .env.example .env
```

Edita `.env` y completa:

- `MONGODB_URI` (con base `/actagol`)
- `SESSION_SECRET` (texto largo aleatorio)
- `SEED_PASSWORD` (mínimo 12 caracteres; clave de las cuentas de prueba)
- `APP_ORIGIN=http://localhost:5173`

```powershell
npm install
npm run crear-usuario
npm start
```

El API queda en `http://localhost:3000`.

### 2. Frontend (otra terminal)

```powershell
cd frontend
npm install
npm run dev
```

Abre `http://localhost:5173`. Vite reenvía `/api` al backend (proxy).

## Cuentas de prueba

Tras `npm run crear-usuario`, todas usan la clave de `SEED_PASSWORD`:

| Correo | Rol |
|--------|-----|
| `admin@actagol.cl` | admin |
| `arbitro@actagol.cl` | arbitro |
| `coordinador@actagol.cl` | coordinador |

## Flujo principal (pauta)

1. Coordinador/admin **programa** un partido.
2. Árbitro/admin **inicia** el partido.
3. Árbitro/admin **registra eventos** (gol, amarilla, roja) — validados en el servidor (plantel, estado).
4. Se consulta el **acta** con marcador e incidencias persistentes.
5. Árbitro/admin **cierra** el encuentro.

Los datos permanecen en MongoDB al reiniciar Express.

## API (resumen)

| Método | Ruta | Quién |
|--------|------|-------|
| POST | `/api/login` | público |
| GET | `/api/me` | autenticado |
| POST | `/api/logout` | sesión |
| GET/POST/PATCH/DELETE | `/api/partidos` | según rol |
| GET/POST/PATCH/DELETE | `/api/eventos` | según rol |

## Notas

- No subir `.env` a Git (está en `.gitignore`).
- Si `mongodb+srv` falla por DNS en Windows, usar URI Legacy (`mongodb://...`) como en el material de conexión Atlas.

## Autores

- Maximiliano Ibarra [Maxi-88](https://github.com/Maxi-88)
- Vicente Pizarro [Vicente3118](https://github.com/Vicente3118)
- Agustin Vergara [TheWaterSeller](https://github.com/TheWaterSeller)

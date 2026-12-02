-- 1. Usuarios y Roles
CREATE TABLE usuarios (
    id SERIAL PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    email VARCHAR(150) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    rol VARCHAR(20) NOT NULL CHECK (rol IN ('arbitro', 'coordinador', 'admin')),
    activo BOOLEAN DEFAULT TRUE,
    creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. Estructura Deportiva
CREATE TABLE competiciones (
    id SERIAL PRIMARY KEY,
    nombre VARCHAR(120) NOT NULL,
    temporada VARCHAR(50) NOT NULL,
    regla_doble_amarilla BOOLEAN DEFAULT TRUE,
    estado VARCHAR(20) DEFAULT 'activa' CHECK (estado IN ('activa', 'finalizada'))
);

CREATE TABLE equipos (
    id SERIAL PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    escudo_url TEXT
);

CREATE TABLE jugadores (
    id SERIAL PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    rut_documento VARCHAR(30) UNIQUE,
    equipo_id INTEGER NOT NULL REFERENCES equipos(id) ON DELETE CASCADE
);

-- 3. Partidos y Planteles
CREATE TABLE partidos (
    id SERIAL PRIMARY KEY,
    competicion_id INTEGER NOT NULL REFERENCES competiciones(id) ON DELETE CASCADE,
    equipo_local_id INTEGER NOT NULL REFERENCES equipos(id),
    equipo_visita_id INTEGER NOT NULL REFERENCES equipos(id),
    arbitro_id INTEGER REFERENCES usuarios(id),
    fecha_hora TIMESTAMP NOT NULL,
    cancha VARCHAR(100) NOT NULL,
    estado VARCHAR(20) DEFAULT 'programado' CHECK (estado IN ('programado', 'en_curso', 'cerrado')),
    CONSTRAINT equipos_distintos CHECK (equipo_local_id <> equipo_visita_id)
);

CREATE TABLE planteles (
    id SERIAL PRIMARY KEY,
    partido_id INTEGER NOT NULL REFERENCES partidos(id) ON DELETE CASCADE,
    jugador_id INTEGER NOT NULL REFERENCES jugadores(id) ON DELETE CASCADE,
    equipo_id INTEGER NOT NULL REFERENCES equipos(id),
    dorsal INTEGER NOT NULL,
    es_titular BOOLEAN DEFAULT TRUE,
    es_capitan BOOLEAN DEFAULT FALSE,
    habilitado BOOLEAN DEFAULT TRUE,
    UNIQUE (partido_id, jugador_id)
);

-- 4. Cronología, Actas y Auditoría
CREATE TABLE eventos (
    id SERIAL PRIMARY KEY,
    partido_id INTEGER NOT NULL REFERENCES partidos(id) ON DELETE CASCADE,
    equipo_id INTEGER NOT NULL REFERENCES equipos(id),
    jugador_id INTEGER NOT NULL REFERENCES jugadores(id),
    jugador_secundario_id INTEGER REFERENCES jugadores(id), -- Para cambios (quien entra/sale)
    tipo VARCHAR(20) NOT NULL CHECK (tipo IN ('gol', 'amarilla', 'roja', 'cambio', 'falta', 'incidencia')),
    periodo VARCHAR(20) NOT NULL CHECK (periodo IN ('1T', '2T', 'alargue', 'penales')),
    minuto INTEGER NOT NULL CHECK (minuto >= 0),
    observaciones TEXT,
    registrado_por INTEGER NOT NULL REFERENCES usuarios(id),
    creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE actas (
    id SERIAL PRIMARY KEY,
    partido_id INTEGER UNIQUE NOT NULL REFERENCES partidos(id) ON DELETE CASCADE,
    goles_local INTEGER NOT NULL DEFAULT 0,
    goles_visita INTEGER NOT NULL DEFAULT 0,
    observaciones_cierre TEXT,
    cerrada_por INTEGER NOT NULL REFERENCES usuarios(id),
    fecha_cierre TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    version INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE correcciones (
    id SERIAL PRIMARY KEY,
    acta_id INTEGER NOT NULL REFERENCES actas(id) ON DELETE CASCADE,
    autorizado_por INTEGER NOT NULL REFERENCES usuarios(id),
    motivo TEXT NOT NULL,
    detalle_cambio TEXT NOT NULL,
    fecha TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
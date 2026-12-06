// API ActaGol — Express + MongoDB + sesión (clases 14, 15 y 16).
import "dotenv/config";
import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import session from "express-session";
import MongoStore from "connect-mongo";
import * as argon2 from "argon2";
import { rateLimit } from "express-rate-limit";
import { Usuario } from "./usuario.mjs";
import { Partido, ESTADOS_PARTIDO } from "./partido.mjs";
import { Evento, TIPOS_EVENTO } from "./evento.mjs";
import { Equipo } from "./equipo.mjs";

const app = express();
const produccion = process.env.NODE_ENV === "production";
const origen = process.env.APP_ORIGIN || "http://localhost:5173";

if (!process.env.MONGODB_URI) {
  throw new Error("Falta MONGODB_URI en el archivo .env");
}
if (!process.env.SESSION_SECRET) {
  throw new Error("Falta SESSION_SECRET en el archivo .env");
}

app.use(
  cors({
    origin: origen,
    credentials: true,
  })
);
app.use(express.json());

if (produccion) {
  app.set("trust proxy", 1);
}

app.use(
  session({
    name: "sid",
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    store: MongoStore.create({ mongoUrl: process.env.MONGODB_URI }),
    cookie: {
      httpOnly: true,
      sameSite: "lax",
      secure: produccion,
      maxAge: 60 * 60 * 1000,
    },
  })
);

app.use("/api", (req, res, next) => {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) {
    return next();
  }
  if (req.get("Origin") !== origen) {
    return res.status(403).json({ error: "Origen no permitido" });
  }
  next();
});

async function requiereUsuario(req, res, next) {
  if (!req.session.userId) {
    return res.status(401).json({ error: "Iniciar sesion" });
  }
  const u = await Usuario.findById(req.session.userId);
  if (!u) {
    return res.status(401).json({ error: "Sesion invalida" });
  }
  req.usuario = u;
  next();
}

function requiereRol(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.usuario.rol)) {
      return res.status(403).json({ error: "Sin permiso" });
    }
    next();
  };
}

app.param("id", (req, res, next, id) => {
  if (!mongoose.isObjectIdOrHexString(id)) {
    return res.status(400).json({ error: "ID invalido" });
  }
  next();
});


const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;


const TRANSICIONES = {
  programado: ["en-curso"],
  "en-curso": ["finalizado"],
  finalizado: [],
};

function fechaValida(texto) {
  if (!FECHA.test(texto)) return false;
  const d = new Date(`${texto}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === texto;
}


function aEntero(valor) {
  if (typeof valor === "number") return Number.isInteger(valor) ? valor : NaN;
  if (typeof valor === "string" && /^\d+$/.test(valor.trim())) {
    return Number(valor.trim());
  }
  return NaN;
}


function validarEquipo(eq, etiqueta) {
  if (!eq || typeof eq !== "object") {
    return { error: `${etiqueta}: falta el equipo` };
  }
  if (typeof eq.id !== "string" || !eq.id.trim()) {
    return { error: `${etiqueta}: falta el id del equipo` };
  }
  if (typeof eq.nombre !== "string" || !eq.nombre.trim()) {
    return { error: `${etiqueta}: falta el nombre del equipo` };
  }
  if (!Array.isArray(eq.jugadores) || eq.jugadores.length === 0) {
    return { error: `${etiqueta}: el plantel no puede estar vacio` };
  }
  const dorsales = new Set();
  const jugadores = [];
  for (const j of eq.jugadores) {
    if (!j || !Number.isInteger(j.dorsal) || j.dorsal < 1) {
      return { error: `${etiqueta}: hay un dorsal invalido` };
    }
    if (typeof j.nombre !== "string" || !j.nombre.trim()) {
      return { error: `${etiqueta}: el dorsal ${j.dorsal} no tiene nombre` };
    }
    if (dorsales.has(j.dorsal)) {
      return { error: `${etiqueta}: el dorsal ${j.dorsal} esta repetido` };
    }
    dorsales.add(j.dorsal);
    jugadores.push({
      dorsal: j.dorsal,
      nombre: j.nombre.trim(),
      titular: j.titular !== false,
    });
  }
  if (!dorsales.has(eq.capitan)) {
    return { error: `${etiqueta}: el capitan debe ser un dorsal del plantel` };
  }
  return {
    equipo: {
      id: eq.id.trim(),
      nombre: eq.nombre.trim(),
      capitan: eq.capitan,
      jugadores,
    },
  };
}

// --- Health ---
app.get("/api/health", async (_req, res) => {
  const estado = mongoose.connection.readyState;
  if (estado !== 1) {
    return res.status(503).json({ ok: false, error: "Sin conexion a MongoDB" });
  }
  res.json({ ok: true, db: "actagol" });
});

// --- Auth ---
const limiteLogin = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  message: { error: "Demasiados intentos" },
});

app.post("/api/login", limiteLogin, async (req, res, next) => {
  const { email, password } = req.body ?? {};
  if (
    typeof email !== "string" ||
    email.length > 254 ||
    typeof password !== "string" ||
    password.length > 128
  ) {
    return res.status(400).json({ error: "Datos invalidos" });
  }

  const u = await Usuario.findOne({
    email: email.trim().toLowerCase(),
  }).select("+passwordHash");

  const valida = u && (await argon2.verify(u.passwordHash, password));
  if (!valida) {
    return res.status(401).json({ error: "Credenciales invalidas" });
  }

  req.session.regenerate((err) => {
    if (err) return next(err);
    req.session.userId = String(u._id);
    req.session.save((err2) => {
      if (err2) return next(err2);
      res.json({ email: u.email, rol: u.rol });
    });
  });
});

app.get("/api/me", requiereUsuario, (req, res) => {
  res.json({ email: req.usuario.email, rol: req.usuario.rol });
});

app.post("/api/logout", (req, res, next) => {
  req.session.destroy((err) => {
    if (err) return next(err);
    res.clearCookie("sid", {
      path: "/",
      httpOnly: true,
      sameSite: "lax",
      secure: produccion,
    });
    res.status(204).end();
  });
});

// --- Partidos (CRUD) ---
app.get("/api/partidos", requiereUsuario, async (_req, res) => {
  res.json(await Partido.find().sort({ fecha: 1, hora: 1 }));
});

app.get("/api/partidos/:id", requiereUsuario, async (req, res) => {
  const partido = await Partido.findById(req.params.id);
  if (!partido) {
    return res.status(404).json({ error: "No existe" });
  }
  res.json(partido);
});

app.post(
  "/api/partidos",
  requiereUsuario,
  requiereRol("coordinador", "admin"),
  async (req, res) => {
    const b = req.body ?? {};
    const texto = (v) => (typeof v === "string" ? v.trim() : "");

    if (!texto(b.competicionId)) {
      return res.status(400).json({ error: "Falta la competicion" });
    }
    if (!fechaValida(texto(b.fecha))) {
      return res.status(400).json({ error: "Fecha invalida (use AAAA-MM-DD)" });
    }
    if (!HORA.test(texto(b.hora))) {
      return res.status(400).json({ error: "Hora invalida (use HH:MM)" });
    }
    const cancha = texto(b.cancha);
    if (cancha.length < 2 || cancha.length > 80) {
      return res.status(400).json({ error: "La cancha debe tener entre 2 y 80 caracteres" });
    }
    if (!texto(b.arbitroCentral)) {
      return res.status(400).json({ error: "Falta el arbitro central" });
    }

    const rl = validarEquipo(b.local, "Local");
    if (rl.error) return res.status(400).json({ error: rl.error });
    const rv = validarEquipo(b.visita, "Visita");
    if (rv.error) return res.status(400).json({ error: rv.error });
    if (rl.equipo.id === rv.equipo.id) {
      return res.status(400).json({ error: "Local y visita no pueden ser el mismo equipo" });
    }

    const nuevo = await Partido.create({
      competicionId: texto(b.competicionId),
      fecha: texto(b.fecha),
      hora: texto(b.hora),
      cancha,
      local: rl.equipo,
      visita: rv.equipo,
      arbitros: {
        central: texto(b.arbitroCentral),
        asistente1: texto(b.asistente1) || "Sin designar",
        asistente2: texto(b.asistente2) || "Sin designar",
        cuarto: texto(b.cuarto) || "Sin designar",
      },
    });
    res.status(201).json(nuevo);
  }
);

app.patch(
  "/api/partidos/:id",
  requiereUsuario,
  requiereRol("arbitro", "coordinador", "admin"),
  async (req, res) => {
    const estado = req.body?.estado;
    if (!ESTADOS_PARTIDO.includes(estado)) {
      return res.status(400).json({ error: "Estado invalido" });
    }

    const partido = await Partido.findById(req.params.id);
    if (!partido) {
      return res.status(404).json({ error: "No existe" });
    }

    // Solo se permiten las transiciones definidas (no se reabre un partido).
    if (!TRANSICIONES[partido.estado].includes(estado)) {
      return res.status(400).json({
        error: `No se puede pasar de "${partido.estado}" a "${estado}"`,
      });
    }

    partido.estado = estado;
    await partido.save();
    res.json(partido);
  }
);

app.delete(
  "/api/partidos/:id",
  requiereUsuario,
  requiereRol("admin"),
  async (req, res) => {
    const borrado = await Partido.findByIdAndDelete(req.params.id);
    if (!borrado) {
      return res.status(404).json({ error: "No existe" });
    }
    await Evento.deleteMany({ partidoId: req.params.id });
    res.status(204).end();
  }
);

// --- Eventos (CRUD de la entidad del flujo) ---
app.get("/api/eventos", requiereUsuario, async (req, res) => {
  const filtro = {};
  if (req.query.partidoId) {
    if (!mongoose.isObjectIdOrHexString(req.query.partidoId)) {
      return res.status(400).json({ error: "ID invalido" });
    }
    filtro.partidoId = req.query.partidoId;
  }
  res.json(await Evento.find(filtro).sort({ minuto: 1, createdAt: 1 }));
});

app.get("/api/eventos/:id", requiereUsuario, async (req, res) => {
  const evento = await Evento.findById(req.params.id);
  if (!evento) {
    return res.status(404).json({ error: "No existe" });
  }
  res.json(evento);
});

app.post(
  "/api/eventos",
  requiereUsuario,
  requiereRol("arbitro", "admin"),
  async (req, res) => {
    const b = req.body ?? {};
    const minuto = aEntero(b.minuto);
    const dorsal = aEntero(b.dorsal);

    if (typeof b.partidoId !== "string" || !mongoose.isObjectIdOrHexString(b.partidoId)) {
      return res.status(400).json({ error: "partidoId invalido" });
    }
    if (!Number.isInteger(minuto) || minuto < 0 || minuto > 120) {
      return res.status(400).json({ error: "El minuto debe ser un entero entre 0 y 120" });
    }
    if (!Number.isInteger(dorsal) || dorsal < 1) {
      return res.status(400).json({ error: "El dorsal debe ser un entero desde 1" });
    }
    if (!TIPOS_EVENTO.includes(b.tipo)) {
      return res.status(400).json({ error: "Tipo invalido (gol, amarilla o roja)" });
    }
    if (!["local", "visita"].includes(b.lado)) {
      return res.status(400).json({ error: "Lado invalido (local o visita)" });
    }
    if (
      b.observacion !== undefined &&
      (typeof b.observacion !== "string" || b.observacion.length > 200)
    ) {
      return res.status(400).json({ error: "La observacion debe ser texto de hasta 200 caracteres" });
    }

    const partido = await Partido.findById(b.partidoId);
    if (!partido) {
      return res.status(404).json({ error: "Partido no existe" });
    }
    if (partido.estado !== "en-curso") {
      return res.status(400).json({ error: "El partido no esta en curso" });
    }

    const equipo = b.lado === "local" ? partido.local : partido.visita;
    const jugador = equipo.jugadores.find((j) => j.dorsal === dorsal);
    if (!jugador) {
      return res.status(400).json({ error: "Jugador no pertenece al plantel" });
    }

    // Regla de consistencia: un jugador expulsado no registra mas eventos.
    const expulsado = await Evento.exists({
      partidoId: b.partidoId,
      lado: b.lado,
      dorsal,
      tipo: "roja",
    });
    if (expulsado) {
      return res.status(400).json({ error: "El jugador ya fue expulsado" });
    }

    const nuevo = await Evento.create({
      partidoId: b.partidoId,
      minuto,
      tipo: b.tipo,
      lado: b.lado,
      dorsal,
      observacion: typeof b.observacion === "string" ? b.observacion : "",
    });
    res.status(201).json(nuevo);
  }
);

app.patch(
  "/api/eventos/:id",
  requiereUsuario,
  requiereRol("arbitro", "admin"),
  async (req, res) => {
    const evento = await Evento.findById(req.params.id);
    if (!evento) {
      return res.status(404).json({ error: "No existe" });
    }

    const partido = await Partido.findById(evento.partidoId);
    if (!partido || partido.estado === "finalizado") {
      return res.status(400).json({ error: "No se puede editar tras el cierre" });
    }

    const b = req.body ?? {};
    if (b.minuto !== undefined) {
      const minuto = aEntero(b.minuto);
      if (!Number.isInteger(minuto) || minuto < 0 || minuto > 120) {
        return res.status(400).json({ error: "El minuto debe ser un entero entre 0 y 120" });
      }
      evento.minuto = minuto;
    }
    if (b.tipo !== undefined) {
      if (!TIPOS_EVENTO.includes(b.tipo)) {
        return res.status(400).json({ error: "Tipo invalido" });
      }
      evento.tipo = b.tipo;
    }
    if (b.observacion !== undefined) {
      if (typeof b.observacion !== "string" || b.observacion.length > 200) {
        return res.status(400).json({ error: "La observacion debe ser texto de hasta 200 caracteres" });
      }
      evento.observacion = b.observacion;
    }

    await evento.save();
    res.json(evento);
  }
);

app.delete(
  "/api/eventos/:id",
  requiereUsuario,
  requiereRol("arbitro", "admin"),
  async (req, res) => {
    const evento = await Evento.findById(req.params.id);
    if (!evento) {
      return res.status(404).json({ error: "No existe" });
    }

    const partido = await Partido.findById(evento.partidoId);
    if (!partido || partido.estado === "finalizado") {
      return res.status(400).json({ error: "No se puede eliminar tras el cierre" });
    }

    await Evento.findByIdAndDelete(req.params.id);
    res.status(204).end();
  }
);

// --- Equipos y Jugadores (Solo Admin para crear) ---
app.get("/api/equipos", requiereUsuario, async (_req, res) => {
  res.json(await Equipo.find().sort({ nombre: 1 }));
});

app.post(
  "/api/equipos",
  requiereUsuario,
  requiereRol("admin"),
  async (req, res) => {
    const nombre = typeof req.body?.nombre === "string" ? req.body.nombre.trim() : "";
    const ciudad = typeof req.body?.ciudad === "string" ? req.body.ciudad.trim() : "";

    if (!nombre) {
      return res.status(400).json({ error: "Falta el nombre del equipo" });
    }

    try {
      const nuevo = await Equipo.create({ nombre, ciudad });
      res.status(201).json(nuevo);
    } catch (err) {
      if (err.code === 11000) {
        return res.status(400).json({ error: "Ya existe un equipo con ese nombre" });
      }
      throw err;
    }
  }
);

app.post(
  "/api/equipos/:id/jugadores",
  requiereUsuario,
  requiereRol("admin"),
  async (req, res) => {
    const dorsal = aEntero(req.body?.dorsal);
    const nombre = typeof req.body?.nombre === "string" ? req.body.nombre.trim() : "";
    const titular = req.body?.titular !== false;

    if (!Number.isInteger(dorsal) || dorsal < 1) {
      return res.status(400).json({ error: "El dorsal debe ser un entero desde 1" });
    }
    if (!nombre) {
      return res.status(400).json({ error: "Falta el nombre del jugador" });
    }

    const equipo = await Equipo.findById(req.params.id);
    if (!equipo) {
      return res.status(404).json({ error: "Equipo no existe" });
    }

    if (equipo.jugadores.some((j) => j.dorsal === dorsal)) {
      return res.status(400).json({ error: `El dorsal ${dorsal} ya existe en este equipo` });
    }

    equipo.jugadores.push({ dorsal, nombre, titular });
    await equipo.save();
    res.status(201).json(equipo);
  }
);



// --- Errores (clase 15) ---
app.use((req, res) => {
  res.status(404).json({ error: "Ruta no encontrada" });
});

app.use((err, req, res, _next) => {
  if (err.name === "ValidationError" && err.errors) {
    const campo = Object.keys(err.errors)[0];
    return res.status(400).json({ error: `Dato invalido en el campo "${campo}"` });
  }
  if (err.name === "CastError" || err.type === "entity.parse.failed") {
    return res.status(400).json({ error: "Datos invalidos" });
  }
  res.status(500).json({ error: "Error interno" });
});

await mongoose.connect(process.env.MONGODB_URI);

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Servidor corriendo en http://localhost:${PORT}`);
});

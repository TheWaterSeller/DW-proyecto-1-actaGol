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
    if (
      typeof b.competicionId !== "string" ||
      typeof b.fecha !== "string" ||
      typeof b.hora !== "string" ||
      typeof b.cancha !== "string" ||
      typeof b.arbitroCentral !== "string" ||
      !b.local ||
      !b.visita
    ) {
      return res.status(400).json({ error: "Datos invalidos" });
    }
    if (b.local.id === b.visita.id) {
      return res.status(400).json({ error: "Equipos iguales" });
    }

    const nuevo = await Partido.create({
      competicionId: b.competicionId.trim(),
      fecha: b.fecha.trim(),
      hora: b.hora.trim(),
      cancha: b.cancha.trim(),
      local: b.local,
      visita: b.visita,
      arbitros: {
        central: b.arbitroCentral.trim(),
        asistente1: b.asistente1?.trim() || "Sin designar",
        asistente2: b.asistente2?.trim() || "Sin designar",
        cuarto: b.cuarto?.trim() || "Sin designar",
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

    // Transiciones simples del flujo de acta.
    if (estado === "en-curso" && partido.estado !== "programado") {
      return res.status(400).json({ error: "Solo se inicia un partido programado" });
    }
    if (estado === "finalizado" && partido.estado !== "en-curso") {
      return res.status(400).json({ error: "Solo se cierra un partido en curso" });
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
    const minuto = Number(b.minuto);
    const dorsal = Number(b.dorsal);

    if (
      typeof b.partidoId !== "string" ||
      !mongoose.isObjectIdOrHexString(b.partidoId) ||
      !Number.isFinite(minuto) ||
      !Number.isFinite(dorsal) ||
      !TIPOS_EVENTO.includes(b.tipo) ||
      !["local", "visita"].includes(b.lado)
    ) {
      return res.status(400).json({ error: "Datos invalidos" });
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
      const minuto = Number(b.minuto);
      if (!Number.isFinite(minuto) || minuto < 0 || minuto > 120) {
        return res.status(400).json({ error: "Minuto invalido" });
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
      if (typeof b.observacion !== "string") {
        return res.status(400).json({ error: "Observacion invalida" });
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

// --- Errores (clase 15) ---
app.use((req, res) => {
  res.status(404).json({ error: "Ruta no encontrada" });
});

app.use((err, req, res, _next) => {
  const entrada =
    ["ValidationError", "CastError"].includes(err.name) ||
    err.type === "entity.parse.failed";
  res.status(entrada ? 400 : 500).json({
    error: entrada ? "Datos invalidos" : "Error interno",
  });
});

await mongoose.connect(process.env.MONGODB_URI);

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Servidor corriendo en http://localhost:${PORT}`);
});

// API ActaGol — Express + MongoDB + sesión (clases 15 y 16).
import "dotenv/config";
import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import session from "express-session";
import MongoStore from "connect-mongo";
import * as argon2 from "argon2";
import { rateLimit } from "express-rate-limit";
import { Usuario } from "./usuario.mjs";

const app = express();
const produccion = process.env.NODE_ENV === "production";
const origen = process.env.APP_ORIGIN || "http://localhost:5173";

if (!process.env.MONGODB_URI) {
  throw new Error("Falta MONGODB_URI en el archivo .env");
}
if (!process.env.SESSION_SECRET) {
  throw new Error("Falta SESSION_SECRET en el archivo .env");
}

// CORS con credentials para que el navegador envíe la cookie de sesión.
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

// Sesión guardada en MongoDB (no JWT).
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

// Rechaza escrituras desde un Origin distinto al permitido (clase 16).
app.use("/api", (req, res, next) => {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) {
    return next();
  }
  if (req.get("Origin") !== origen) {
    return res.status(403).json({ error: "Origen no permitido" });
  }
  next();
});

// --- Middlewares de acceso ---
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

function requiereAdmin(req, res, next) {
  if (req.usuario.rol !== "admin") {
    return res.status(403).json({ error: "Sin permiso" });
  }
  next();
}

// --- Health (público) ---
app.get("/api/health", async (_req, res) => {
  const estado = mongoose.connection.readyState;
  if (estado !== 1) {
    return res.status(503).json({ ok: false, error: "Sin conexion a MongoDB" });
  }
  res.json({ ok: true, db: "actagol" });
});

// --- Login (con límite de intentos) ---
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

// --- Sesión actual y logout ---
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

// Conectar a Mongo y escuchar.
await mongoose.connect(process.env.MONGODB_URI);

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Servidor corriendo en http://localhost:${PORT}`);
});

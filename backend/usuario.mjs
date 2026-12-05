// Modelo de usuario (estilo clase 16).
// Guarda el hash de la clave, nunca la clave en texto plano.
import mongoose from "mongoose";

// Roles de ActaGol (equivalente a encargado/admin del cibercafé).
export const ROLES = ["arbitro", "coordinador", "admin"];

const esquema = new mongoose.Schema({
  email: {
    type: String,
    required: true,
    lowercase: true,
    trim: true,
    unique: true,
  },
  // select: false = no se incluye en consultas normales
  passwordHash: {
    type: String,
    required: true,
    select: false,
  },
  rol: {
    type: String,
    enum: ROLES,
    default: "arbitro",
  },
});

export const Usuario = mongoose.model("Usuario", esquema, "usuarios");

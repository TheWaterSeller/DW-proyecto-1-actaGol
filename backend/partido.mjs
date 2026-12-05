// Modelo Partido (estilo clase 15: esquema + validaciones).
import mongoose from "mongoose";

export const ESTADOS_PARTIDO = ["programado", "en-curso", "finalizado"];

const jugadorEsquema = new mongoose.Schema(
  {
    dorsal: { type: Number, required: true, min: 1 },
    nombre: { type: String, required: true, trim: true },
    titular: { type: Boolean, default: true },
  },
  { _id: false }
);

const equipoEsquema = new mongoose.Schema(
  {
    id: { type: String, required: true, trim: true },
    nombre: { type: String, required: true, trim: true },
    capitan: { type: Number, required: true },
    jugadores: { type: [jugadorEsquema], default: [] },
  },
  { _id: false }
);

const esquema = new mongoose.Schema(
  {
    competicionId: { type: String, required: true, trim: true },
    fecha: { type: String, required: true, trim: true },
    hora: { type: String, required: true, trim: true },
    cancha: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    local: { type: equipoEsquema, required: true },
    visita: { type: equipoEsquema, required: true },
    estado: {
      type: String,
      enum: ESTADOS_PARTIDO,
      default: "programado",
    },
    arbitros: {
      central: { type: String, required: true, trim: true },
      asistente1: { type: String, default: "Sin designar", trim: true },
      asistente2: { type: String, default: "Sin designar", trim: true },
      cuarto: { type: String, default: "Sin designar", trim: true },
    },
  },
  { timestamps: true }
);

export const Partido = mongoose.model("Partido", esquema, "partidos");

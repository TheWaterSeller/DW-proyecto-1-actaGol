// Modelo Evento de partido (entidad CRUD principal del flujo de acta).
import mongoose from "mongoose";

export const TIPOS_EVENTO = ["gol", "amarilla", "roja"];

const esquema = new mongoose.Schema(
  {
    partidoId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Partido",
      required: true,
    },
    minuto: { type: Number, required: true, min: 0, max: 120 },
    tipo: { type: String, enum: TIPOS_EVENTO, required: true },
    // "local" o "visita" — lado del partido
    lado: { type: String, enum: ["local", "visita"], required: true },
    dorsal: { type: Number, required: true, min: 1 },
    observacion: { type: String, default: "", trim: true, maxlength: 200 },
  },
  { timestamps: true }
);

esquema.index({ partidoId: 1, minuto: 1 });

export const Evento = mongoose.model("Evento", esquema, "eventos");

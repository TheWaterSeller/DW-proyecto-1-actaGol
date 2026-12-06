import mongoose from "mongoose";

const jugadorEsquema = new mongoose.Schema(
  {
    dorsal: { type: Number, required: true, min: 1 },
    nombre: { type: String, required: true, trim: true },
    titular: { type: Boolean, default: true },
  },
  { _id: false }
);

const esquema = new mongoose.Schema(
  {
    nombre: { type: String, required: true, unique: true, trim: true },
    ciudad: { type: String, default: "", trim: true },
    jugadores: { type: [jugadorEsquema], default: [] },
  },
  { timestamps: true }
);

export const Equipo = mongoose.model("Equipo", esquema, "equipos");
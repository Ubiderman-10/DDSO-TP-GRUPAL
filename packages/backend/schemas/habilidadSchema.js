import mongoose from "mongoose";
import { Habilidad } from "../domain/Habilidad.js";

const habilidadSchema = new mongoose.Schema(
  {
    titulo: { type: String, required: true, trim: true },
    codigo: { type: String, required: true, unique: true, trim: true },
    descripcion: { type: String, trim: true },
  },
  {
    timestamps: true,
    collection: "habilidades",
  },
);

// Vincula la clase de dominio con el Schema
habilidadSchema.loadClass(Habilidad);

export const HabilidadModel = mongoose.model("Habilidad", habilidadSchema);

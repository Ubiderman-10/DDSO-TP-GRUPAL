import mongoose from "mongoose";
import { Usuario, RolUsuario } from "../domain/Usuario.js";

const usuarioSchema = new mongoose.Schema(
  {
    // El índice único es la garantía final contra emails repetidos, incluso con dos registros a la vez
    email: { type: String, required: true, unique: true, trim: true, lowercase: true },
    // Nunca se guarda la contraseña: solo su hash (bcrypt)
    passwordHash: { type: String, required: true },
    rol: { type: String, required: true, enum: Object.values(RolUsuario) },
    colectivo: { type: mongoose.Schema.Types.ObjectId, ref: "Colectivo", default: null },
    personaColaboradora: { type: mongoose.Schema.Types.ObjectId, ref: "PersonaColaboradora", default: null },
  },
  {
    timestamps: true,
    collection: "usuarios",
  },
);

// Vincula la clase de dominio con el Schema
usuarioSchema.loadClass(Usuario);

export const UsuarioModel = mongoose.model("Usuario", usuarioSchema);

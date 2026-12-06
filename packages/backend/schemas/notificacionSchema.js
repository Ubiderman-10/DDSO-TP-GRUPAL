import mongoose from "mongoose";
import { Notificacion } from "../domain/Notificacion.js";
import { TipoMedioContacto, MedioDeContacto } from "../domain/MedioDeContacto.js";

const medioExternoUtilizadoSchema = new mongoose.Schema(
  {
    tipo: { type: String, required: true, enum: Object.values(TipoMedioContacto) },
    valor: { type: String, required: true, trim: true },
  },
  { _id: false },
);
medioExternoUtilizadoSchema.loadClass(MedioDeContacto);

const notificacionSchema = new mongoose.Schema(
  {
    fecha: { type: Date, default: Date.now },
    contenido: { type: String, required: true, trim: true },
    colectivo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Colectivo",
      required: true,
    },
    personaColaboradora: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "PersonaColaboradora",
      required: true,
    },
    // Se guarda una copia del perfil (id y nombre) y no el perfil entero: la notificación
    // conserva a qué perfil apuntaba aunque después cambie.
    perfil: {
      id: { type: mongoose.Schema.Types.Mixed, required: true },
      nombre: { type: String, trim: true },
    },
    // Lo mismo con el proyecto del perfil (id y título), para mostrarlo en la bandeja.
    // No es obligatorio: los mensajes guardados antes no lo tienen
    proyecto: {
      id: { type: mongoose.Schema.Types.Mixed },
      titulo: { type: String, trim: true },
    },
    mediosExternosUtilizados: {
      type: [medioExternoUtilizadoSchema],
      default: [],
    },
  },
  {
    timestamps: true,
    collection: "notificaciones",
  },
);

notificacionSchema.loadClass(Notificacion);

export const NotificacionModel = mongoose.model("Notificacion", notificacionSchema);
export { notificacionSchema };

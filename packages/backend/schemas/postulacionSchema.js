import mongoose from "mongoose";
import { Postulacion, EstadoPostulacion, OrigenBaja } from "../domain/Postulacion.js";

const postulacionSchema = new mongoose.Schema({
    perfil: { type: mongoose.Schema.Types.ObjectId, ref: "Perfil", required: true },
    proyecto: { type: mongoose.Schema.Types.ObjectId, ref: "Proyecto", required: true },
    personaColaboradora: { type: mongoose.Schema.Types.ObjectId, ref: "PersonaColaboradora", required: true },
    esAnonima: { type: Boolean, default: false },
    estado: { type: String, required: true, enum: Object.values(EstadoPostulacion), default: EstadoPostulacion.PENDIENTE },
    fechaPostulacion: { type: Date, default: Date.now },
    fechaRevision: { type: Date, default: null },
    fechaBaja: { type: Date, default: null },
    origenBaja: { type: String, enum: [...Object.values(OrigenBaja), null], default: null },
}, {
    timestamps: true,
    collection: "postulaciones",
});

postulacionSchema.index({ perfil: 1, estado: 1 });
postulacionSchema.index({ proyecto: 1, estado: 1 });
postulacionSchema.index({ personaColaboradora: 1, proyecto: 1 });


postulacionSchema.index(
    { perfil: 1, personaColaboradora: 1 },
    { unique: true, partialFilterExpression: { estado: { $in: [EstadoPostulacion.PENDIENTE, EstadoPostulacion.ACEPTADA] } } },
);

postulacionSchema.loadClass(Postulacion);

export const PostulacionModel = mongoose.model("Postulacion", postulacionSchema);

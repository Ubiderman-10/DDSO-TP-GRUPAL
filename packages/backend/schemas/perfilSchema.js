import mongoose from "mongoose";
import { Perfil, ModalidadColaboracion, UnidadCompromiso } from "../domain/Perfil.js";

const noVacio = (lista) => Array.isArray(lista) && lista.length > 0;

const perfilSchema = new mongoose.Schema({
    nombre: { type: String, required: true, trim: true },
    descripcion: { type: String, required: true, trim: true },
    unidadCompromiso: { type: String, required: true, enum: Object.values(UnidadCompromiso) },
    cantidadHoras: {
        type: Number, required: true, min: 1,
        validate: { validator: Number.isInteger, message: "La cantidad de horas debe ser un entero" },
    },
    limiteColaboraciones: {
        type: Number, default: null,
        validate: { validator: (v) => v === null || (Number.isInteger(v) && v >= 1), message: "El límite de colaboraciones debe ser un entero positivo" },
    },
    modalidadesColaboracion: {
        type: [{ type: String, enum: Object.values(ModalidadColaboracion) }],
        validate: { validator: noVacio, message: "El perfil debe tener al menos una modalidad de colaboración" },
    },
    
    habilidadesRequeridas: {
        type: [{ type: mongoose.Schema.Types.ObjectId, ref: "Habilidad" }],
        validate: { validator: noVacio, message: "El perfil debe tener al menos una habilidad requerida" },
    },
    habilidadesOpcionales: { type: [{ type: mongoose.Schema.Types.ObjectId, ref: "Habilidad" }], default: [] },
    proyecto: { type: mongoose.Schema.Types.ObjectId, ref: "Proyecto", required: true },
    // Baja lógica: los repositorios filtran eliminado en cada consulta
    eliminado: { type: Boolean, default: false },
}, {
    timestamps: true,
    collection: "perfiles",
});

// Las postulaciones no se guardan en el perfil: viven en su propia colección y apuntan al perfil.
// Este virtual solo resuelve la relación al poblar. Requiere que exista el modelo "Postulacion"
// con un campo `perfil`; hasta entonces no se puede agregar "postulaciones" a los populates.
perfilSchema.virtual("postulaciones", { ref: "Postulacion", localField: "_id", foreignField: "perfil" });

perfilSchema.index({ proyecto: 1 });
perfilSchema.index({ habilidadesRequeridas: 1 });

perfilSchema.loadClass(Perfil);

export const PerfilModel = mongoose.model("Perfil", perfilSchema);
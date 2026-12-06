import mongoose from "mongoose";
import { Proyecto, EstadoProyecto } from "../domain/Proyecto.js";
import { Hito } from "../domain/Hito.js";

const hitoSubSchema = new mongoose.Schema({
  descripcion: { type: String, required: true, trim: true },
  porcentajeConcrecion: {
    type: Number, required: true, min: 0, max: 100,
    validate: { validator: Number.isInteger, message: "El porcentaje de concreción debe ser un entero" },
  },
  fecha: { type: Date, default: Date.now },
  // El hito está embebido: no pasa por las consultas, así que su baja se filtra en el dominio (Proyecto.hitosActivos)
  eliminado: { type: Boolean, default: false },
});

hitoSubSchema.virtual("proyecto").get(function () { return this.ownerDocument(); });
hitoSubSchema.loadClass(Hito);

const proyectoSchema = new mongoose.Schema({
  titulo: { type: String, required: true, trim: true },
  descripcion: { type: String, required: true, trim: true },
  colectivo: { type: mongoose.Schema.Types.ObjectId, ref: "Colectivo", required: true },
  estado: { type: String, enum: Object.values(EstadoProyecto), default: EstadoProyecto.PUBLICADO },
  fechaAlta: { type: Date, default: Date.now },
  fechaCierre: { type: Date, default: null },
  fechaCierreProgramada: { type: Date, default: null },
  busquedaAbierta: { type: Boolean, default: false },
  busquedaAbiertaHasta: { type: Date, default: null },
  enlaceSistemaEnFuncionamiento: { type: String, default: null },
  enlaceCodigoFuente: { type: String, default: null },
  hitos: [hitoSubSchema],
  // Baja lógica: los repositorios filtran eliminado en cada consulta
  eliminado: { type: Boolean, default: false },
}, {
  timestamps: true,
  collection: "proyectos",
  toJSON: { virtuals: true },
});

proyectoSchema.virtual("perfiles", { ref: "Perfil", localField: "_id", foreignField: "proyecto" });

proyectoSchema.loadClass(Proyecto);

export const ProyectoModel = mongoose.model("Proyecto", proyectoSchema);
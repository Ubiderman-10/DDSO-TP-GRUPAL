import mongoose from "mongoose";
import { Colectivo } from "../domain/Colectivo.js";
import { TipoDeColectivo } from "../domain/TipoDeColectivo.js";

const tipoDeColectivoSchema = new mongoose.Schema(
  {
    nombre: {
      type: String,
      required: true,
      enum: TipoDeColectivo.VALORES_PERMITIDOS,
      trim: true,
    },
  },
  { _id: false },
);

const paisSchema = new mongoose.Schema(
  {
    nombre: { type: String, required: true, trim: true },
  },
  { _id: false },
);

const provinciaSchema = new mongoose.Schema(
  {
    nombre: { type: String, required: true, trim: true },
  },
  { _id: false },
);

const colectivoSchema = new mongoose.Schema(
  {
    nombre: { type: String, required: true, trim: true },
    descripcion: { type: String, required: true, trim: true },
    tipo: { type: tipoDeColectivoSchema, required: true },
    pais: { type: paisSchema, default: null },
    provincia: { type: provinciaSchema, default: null },
    ciudad: { type: String, default: null, trim: true },
    proyectos: [{ type: mongoose.Schema.Types.ObjectId, ref: "Proyecto" }],
  },
  {
    timestamps: true,
    collection: "colectivos",
  },
);

// Las notificaciones enviadas NO se persisten en el colectivo: la relación vive en Notificación.
// Este virtual solo mantiene la lista en memoria para que los métodos de dominio
// (enviarNotificacion, contactarColaborador, ...) funcionen sobre documentos leídos de la base.
colectivoSchema
  .virtual("notificacionesEnviadas")
  .get(function () {
    this.$locals.notificacionesEnviadas ??= [];
    return this.$locals.notificacionesEnviadas;
  })
  .set(function (notificaciones) {
    this.$locals.notificacionesEnviadas = notificaciones;
  });

colectivoSchema.loadClass(Colectivo);

export const ColectivoModel = mongoose.model("Colectivo", colectivoSchema);

import mongoose from "mongoose";
import { PersonaColaboradora } from "../domain/PersonaColaboradora.js";
import { TipoCuenta } from "../domain/Cuenta.js";
import { MedioDeContacto, TipoMedioContacto } from "../domain/MedioDeContacto.js";

// Las cuentas no tienen existencia propia fuera de la persona: se embeben
const cuentaSchema = new mongoose.Schema(
  {
    nombreUsuario: { type: String, required: true, trim: true },
    tipo: { type: String, required: true, enum: Object.values(TipoCuenta) },
  },
  { _id: false },
);

// Igual que las cuentas, los medios de contacto viven dentro de la persona.
// Se vincula la clase de dominio para que los documentos leídos conserven esIgualA().
const medioDeContactoSchema = new mongoose.Schema(
  {
    tipo: { type: String, required: true, enum: Object.values(TipoMedioContacto) },
    valor: { type: String, required: true, trim: true },
  },
  { _id: false },
);
medioDeContactoSchema.loadClass(MedioDeContacto);

const personaColaboradoraSchema = new mongoose.Schema(
  {
    nombreFantasia: { type: String, trim: true },
    nombre: { type: String, trim: true },
    apellido: { type: String, trim: true },
    pronombres: { type: [String], default: [] },
    presentacion: { type: String, trim: true },
    cuentas: { type: [cuentaSchema], default: [] },
    mediosDeContacto: { type: [medioDeContactoSchema], default: [] },
    aceptaMensajeriaInterna: { type: Boolean, default: false },
    // Las habilidades son un catálogo compartido: se referencian y se resuelven con populate
    habilidades: [{ type: mongoose.Schema.Types.ObjectId, ref: "Habilidad" }],
  },
  {
    timestamps: true,
    collection: "personas_colaboradoras",
  },
);

// Las postulaciones NO se persisten en la persona: la relación vive en Postulación (que referencia
// a la persona y al perfil). Este virtual solo mantiene la lista en memoria para que los métodos de
// dominio (agregarPostulacion, puedeVerDatosPersonales) funcionen sobre documentos leídos de la base:
// quien necesita esa lista la carga desde el repositorio de postulaciones y se la asigna.
personaColaboradoraSchema
  .virtual("postulaciones")
  .get(function () {
    this.$locals.postulaciones ??= [];
    return this.$locals.postulaciones;
  })
  .set(function (postulaciones) {
    this.$locals.postulaciones = postulaciones;
  });

// Lo mismo pasa con las notificaciones recibidas: se persisten en Notificación (que referencia
// a la persona) y acá solo se mantienen en memoria para recibirNotificacion().
personaColaboradoraSchema
  .virtual("notificacionesRecibidas")
  .get(function () {
    this.$locals.notificacionesRecibidas ??= [];
    return this.$locals.notificacionesRecibidas;
  })
  .set(function (notificaciones) {
    this.$locals.notificacionesRecibidas = notificaciones;
  });

// Vincula la clase de dominio con el Schema
personaColaboradoraSchema.loadClass(PersonaColaboradora);

export const PersonaColaboradoraModel = mongoose.model(
  "PersonaColaboradora",
  personaColaboradoraSchema,
);

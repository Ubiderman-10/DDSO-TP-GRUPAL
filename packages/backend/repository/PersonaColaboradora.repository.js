import mongoose from "mongoose";
import { PersonaColaboradoraModel } from "../schemas/personaColaboradoraSchema.js";

// Siempre se leen con las habilidades pobladas: los métodos de dominio
// (tieneHabilidad, Perfil.esCompatibleCon, ...) comparan por código de habilidad.
export class PersonaColaboradoraRepository {
  constructor() {
    this.model = PersonaColaboradoraModel;
  }

  async buscarPersonaPorId(id) {
    if (!mongoose.isObjectIdOrHexString(id)) {
      return null; // un id con formato inválido no puede existir
    }
    return await this.model.findById(id).populate("habilidades");
  }

  async buscarTodasLasPersonas() {
    return await this.model.find().populate("habilidades");
  }

  // Personas que tienen al menos una de las habilidades dadas (las requeridas de un perfil): es lo que pide
  // Perfil.esCompatibleCon para poder postularse
  async buscarPersonasConAlgunaHabilidad(habilidadIds) {
    return await this.model.find({ habilidades: { $in: habilidadIds } }).populate("habilidades");
  }

  async guardarPersona(persona) {
    // Un documento leído de la base se actualiza; una entidad nueva se inserta
    const documento = persona instanceof this.model ? persona : new this.model(persona);
    await documento.save(); // valida contra el Schema
    return await documento.populate("habilidades");
  }

  async eliminarPersona(id) {
    if (!mongoose.isObjectIdOrHexString(id)) {
      return false;
    }
    const resultado = await this.model.deleteOne({ _id: id });
    return resultado.deletedCount > 0;
  }
}

import { ColaboracionModel } from "../schemas/colaboracionSchema.js";

export class ColaboracionRepository {
  constructor() {
    this.model = ColaboracionModel;
  }

  async guardarColaboracion(colaboracion) {
    return await new ColaboracionModel(colaboracion).save();
  }

  async buscarPorProyecto(proyectoId) {
    return await ColaboracionModel.find({ proyecto: proyectoId }).populate("personaColaboradora");
  }

  async buscarPorPersona(personaColaboradoraId) {
    return await ColaboracionModel.find({ personaColaboradora: personaColaboradoraId }).populate("proyecto");
  }

  async idsDeProyectosDe(personaColaboradoraId) {
    return await ColaboracionModel.distinct("proyecto", { personaColaboradora: personaColaboradoraId });
  }
}
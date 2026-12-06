import { HabilidadModel } from "../schemas/habilidadSchema.js";

export class HabilidadRepository {
  constructor() {
    this.model = HabilidadModel;
  }

  async buscarHabilidadPorCodigo(codigo) {
    return await this.model.findOne({ codigo });
  }

  async buscarTodasLasHabilidades() {
    return await this.model.find();
  }

  async guardarHabilidad(habilidad) {
    const nuevaHabilidad = new this.model(habilidad); // entidad -> documento
    return await nuevaHabilidad.save(); // valida contra el Schema e inserta
  }

  async eliminarHabilidad(codigo) {
    const resultado = await this.model.deleteOne({ codigo });
    return resultado.deletedCount > 0;
  }
}

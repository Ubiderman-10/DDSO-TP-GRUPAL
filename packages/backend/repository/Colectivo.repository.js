import mongoose from "mongoose";
import { ColectivoModel } from "../schemas/colectivoSchema.js";

// Siempre lee y escribe en Mongo: no guarda copias en memoria, así cada consulta devuelve
// el estado actual y con los proyectos poblados.
export class ColectivoRepository {
  constructor(model = ColectivoModel) {
    this.model = model;
  }

  async buscarColectivoPorId(id) {
    if (!mongoose.isObjectIdOrHexString(id)) {
      return null; // un id con formato inválido no puede existir
    }
    return await this.model.findById(id).populate("proyectos");
  }

  async buscarTodosLosColectivos() {
    return await this.model.find().populate("proyectos");
  }

  async buscarColectivosPaginado({ page = 1, pageSize = 10 } = {}) {
    const skip = (page - 1) * pageSize;
    const [items, total] = await Promise.all([
      this.model.find().populate("proyectos").skip(skip).limit(pageSize),
      this.model.countDocuments(),
    ]);

    return {
      items,
      total,
      page,
      pageSize,
      totalPages: total === 0 ? 0 : Math.ceil(total / pageSize),
    };
  }

  // Un documento leído de la base se actualiza; una entidad nueva se inserta
  async guardarColectivo(colectivo) {
    const documento = colectivo instanceof this.model ? colectivo : new this.model(colectivo);
    return await documento.save();
  }

  async eliminarColectivo(id) {
    if (!mongoose.isObjectIdOrHexString(id)) {
      return false;
    }
    const resultado = await this.model.deleteOne({ _id: id });
    return resultado.deletedCount > 0;
  }
}

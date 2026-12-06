import mongoose from "mongoose";
import { NotificacionModel } from "../schemas/notificacionSchema.js";

// Siempre se leen con el colectivo poblado: la notificación informa su nombre.
// En los mensajes enviados por un colectivo también se puebla a quién se le escribió (solo el nombre, nunca sus contactos)
const DE_LA_BANDEJA_DEL_COLECTIVO = ["colectivo", { path: "personaColaboradora", select: "nombreFantasia nombre apellido" }];
export class NotificacionRepository {
  constructor(model = NotificacionModel) {
    this.model = model;
  }

  async buscarNotificacionPorId(id) {
    if (!mongoose.isObjectIdOrHexString(id)) {
      return null; // un id con formato inválido no puede existir
    }
    return await this.model.findById(id).populate("colectivo");
  }

  async buscarNotificacionesPorColectivo(colectivoId) {
    if (!mongoose.isObjectIdOrHexString(colectivoId)) {
      return [];
    }
    return await this.model.find({ colectivo: colectivoId }).sort({ fecha: -1 }).populate(DE_LA_BANDEJA_DEL_COLECTIVO);
  }

  async buscarNotificacionesPorColectivoPaginado({ colectivoId, page = 1, pageSize = 10 } = {}) {
    if (!mongoose.isObjectIdOrHexString(colectivoId)) {
      return { items: [], total: 0, page, pageSize, totalPages: 0 };
    }
    const skip = (page - 1) * pageSize;
    const [items, total] = await Promise.all([
      this.model
        .find({ colectivo: colectivoId })
        .sort({ fecha: -1 })
        .skip(skip)
        .limit(pageSize)
        .populate(DE_LA_BANDEJA_DEL_COLECTIVO),
      this.model.countDocuments({ colectivo: colectivoId }),
    ]);

    return {
      items,
      total,
      page,
      pageSize,
      totalPages: total === 0 ? 0 : Math.ceil(total / pageSize),
    };
  }

  async buscarNotificacionesPorPersona(personaId) {
    if (!mongoose.isObjectIdOrHexString(personaId)) {
      return [];
    }
    return await this.model.find({ personaColaboradora: personaId }).sort({ fecha: -1 }).populate("colectivo");
  }

  async buscarNotificacionesPorPersonaPaginado({ personaId, page = 1, pageSize = 10 } = {}) {
    if (!mongoose.isObjectIdOrHexString(personaId)) {
      return { items: [], total: 0, page, pageSize, totalPages: 0 };
    }
    const skip = (page - 1) * pageSize;
    const [items, total] = await Promise.all([
      this.model
        .find({ personaColaboradora: personaId })
        .sort({ fecha: -1 })
        .skip(skip)
        .limit(pageSize)
        .populate("colectivo"),
      this.model.countDocuments({ personaColaboradora: personaId }),
    ]);

    return {
      items,
      total,
      page,
      pageSize,
      totalPages: total === 0 ? 0 : Math.ceil(total / pageSize),
    };
  }

  async guardarNotificacion(notificacion) {
    // Un documento leído de la base se actualiza; una entidad nueva se inserta
    const documento = notificacion instanceof this.model ? notificacion : new this.model(notificacion);
    await documento.save(); // valida contra el Schema
    return await documento.populate("colectivo");
  }
}

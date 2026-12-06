import { ProyectoModel } from "../schemas/proyectoSchema.js";
import { EstadoProyecto } from "../domain/Proyecto.js";
import { tituloODescripcionContiene } from "./textoBuscable.js";

// Baja lógica: todas las lecturas ven solo lo que no está eliminado.
// Se usa { $ne: true } y no { eliminado: false }: los documentos creados antes de agregar el campo no lo tienen,
// y "eliminado: false" no los encuentra (desaparecerían).
const ACTIVO = { eliminado: { $ne: true } };

// El populate no pasa por las condiciones de la consulta: lleva su propio match
const POPULATES = [
  { path: "colectivo" },
  { path: "perfiles", match: ACTIVO, populate: ["habilidadesRequeridas", "habilidadesOpcionales"] },
];

export class ProyectoRepository {
  constructor(model = ProyectoModel) {
    this.model = model;
  }

  async buscarProyectoPorId(id) {
    return await this.model.findOne({ _id: id, ...ACTIVO }).populate(POPULATES);
  }

  // Más recientes primero. El texto (opcional) se busca en el título y la descripción
  async buscarProyectosPaginado({ page = 1, pageSize = 10, texto } = {}) {
    const skip = (page - 1) * pageSize;
    const filtro = texto ? { ...ACTIVO, ...tituloODescripcionContiene(texto) } : ACTIVO;
    const [items, total] = await Promise.all([
      this.model.find(filtro).sort({ fechaAlta: -1 }).populate(POPULATES).skip(skip).limit(pageSize),
      this.model.countDocuments(filtro),
    ]);
    return { items, total, page, pageSize, totalPages: total === 0 ? 0 : Math.ceil(total / pageSize) };
  }

  // Todos los proyectos no eliminados de un colectivo, del más viejo al más nuevo y sin poblar nada:
  // los usa la línea de tiempo pública, que solo necesita título, fechas e hitos
  async buscarDeColectivo(colectivoId) {
    return await this.model.find({ colectivo: colectivoId, ...ACTIVO }).sort({ fechaAlta: 1 });
  }

  // Proyectos que siguen publicados pero cuya fecha de cierre programada ya se cumplió: los toma el cierre automático.
  // $lte no encuentra los que tienen la fecha en null, que son los que no programaron nada
  async buscarVencidosParaCerrar(ahora = new Date()) {
    return await this.model.find({ estado: EstadoProyecto.PUBLICADO, fechaCierreProgramada: { $lte: ahora }, ...ACTIVO });
  }

  async guardarProyecto(proyecto) {
    if (proyecto instanceof this.model) {
      return await proyecto.save();
    }
    const { perfiles, ...persistibles } = proyecto;
    return await new this.model(persistibles).save();
  }

  // Baja lógica: se marca como eliminado y devuelve el proyecto, o null si no existía o ya estaba eliminado
  async softDelete(id) {
    return await this.model.findOneAndUpdate({ _id: id, ...ACTIVO }, { eliminado: true }, { new: true });
  }
}
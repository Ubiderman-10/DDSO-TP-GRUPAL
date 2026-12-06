import { PerfilModel } from "../schemas/perfilSchema.js";
import { EstadoProyecto } from "../domain/Proyecto.js";
import { tituloODescripcionContiene } from "./textoBuscable.js";

// Baja lógica: todas las lecturas ven solo lo que no está eliminado.
// Se usa { $ne: true } y no { eliminado: false }: los documentos creados antes de agregar el campo no lo tienen,
// y "eliminado: false" no los encuentra (desaparecerían).
const ACTIVO = { eliminado: { $ne: true } };

// Es la versión en consulta de Proyecto.aceptaPostulaciones(): la búsqueda está abierta, la fecha límite no pasó
// (sin fecha límite no vence nunca) y la fecha de cierre automático no se cumplió. Si cambia la regla del dominio, cambia acá.
// "$not: { $lte }" encuentra tanto los que no programaron el cierre (null o sin el campo) como los que lo programaron a futuro
export const BUSCANDO_COLABORACIONES = (ahora) => ({
  busquedaAbierta: true,
  $or: [{ busquedaAbiertaHasta: null }, { busquedaAbiertaHasta: { $gte: ahora } }],
  fechaCierreProgramada: { $not: { $lte: ahora } },
});

const POPULATES = ["habilidadesRequeridas", "habilidadesOpcionales", { path: "proyecto", select: "titulo" }];

export class PerfilRepository {
  constructor(model = PerfilModel) {
    this.model = model;
  }

  async buscarPerfilPorId(id) {
    return await this.model.findOne({ _id: id, ...ACTIVO }).populate(POPULATES);
  }

  async buscarPerfilDeProyecto(proyectoId, perfilId) {
    return await this.model.findOne({ _id: perfilId, proyecto: proyectoId, ...ACTIVO }).populate(POPULATES);
  }

  // Perfiles que piden al menos una de las habilidades dadas (como Perfil.esCompatibleCon), solo de proyectos que hoy
  // reciben postulaciones. El populate del proyecto lleva su propio match: si el proyecto está cerrado, eliminado,
  // sin la búsqueda abierta, con la búsqueda vencida o no coincide con el texto buscado, el perfil queda con proyecto null.
  // Los filtros ya llegan validados (valores del enumerado y texto plano)
  async buscarPerfilesConAlgunaRequerida(habilidadIds, { unidadCompromiso, modalidad, texto } = {}, ahora = new Date()) {
    const filtro = { habilidadesRequeridas: { $in: habilidadIds }, ...ACTIVO };
    if (unidadCompromiso) filtro.unidadCompromiso = unidadCompromiso;
    if (modalidad) filtro.modalidadesColaboracion = modalidad;

    const matchProyecto = { estado: EstadoProyecto.PUBLICADO, ...ACTIVO, ...BUSCANDO_COLABORACIONES(ahora) };
    if (texto) matchProyecto.$and = [tituloODescripcionContiene(texto)];

    return await this.model
      .find(filtro)
      .populate([
        "habilidadesRequeridas",
        "habilidadesOpcionales",
        { path: "proyecto", match: matchProyecto, populate: { path: "colectivo" } }
      ]);
  }

  async listarPerfilesPorProyecto(proyectoId) {
    return await this.model.find({ proyecto: proyectoId, ...ACTIVO }).populate(POPULATES);
  }

  async guardarPerfil(perfil) {
    const documento = perfil instanceof this.model ? perfil : new this.model(perfil);
    await documento.save();
    return await documento.populate(POPULATES);
  }

  // Baja lógica: se marca como eliminado y devuelve el perfil, o null si no existía o ya estaba eliminado
  async softDelete(id) {
    return await this.model.findOneAndUpdate({ _id: id, ...ACTIVO }, { eliminado: true }, { new: true });
  }

  // El updateMany no pasa por ningún filtro automático: lleva su propia condición
  async softDeleteDeProyecto(proyectoId) {
    return await this.model.updateMany({ proyecto: proyectoId, ...ACTIVO }, { eliminado: true });
  }
}
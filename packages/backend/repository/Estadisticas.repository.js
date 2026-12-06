import { ProyectoModel } from "../schemas/proyectoSchema.js";
import { ColectivoModel } from "../schemas/colectivoSchema.js";
import { PersonaColaboradoraModel } from "../schemas/personaColaboradoraSchema.js";
import { PerfilModel } from "../schemas/perfilSchema.js";
import { PostulacionModel } from "../schemas/postulacionSchema.js";
import { EstadoProyecto } from "../domain/Proyecto.js";
import { BUSCANDO_COLABORACIONES } from "./Perfil.repository.js";

// Baja lógica: lo que se dio de baja no cuenta en las estadísticas
const ACTIVO = { eliminado: { $ne: true } };

// Estadísticas globales de la plataforma (requerimientos adicionales 16 y 30). Los conteos los hace Mongo con el
// Aggregation Framework: a la aplicación llega solo el resultado, nunca los documentos. Ninguna consulta devuelve
// datos de personas: son números (y los títulos de las habilidades, que son públicos).
export class EstadisticasRepository {
  // Los modelos se pueden reemplazar en los tests
  constructor({
    proyecto = ProyectoModel,
    colectivo = ColectivoModel,
    persona = PersonaColaboradoraModel,
    perfil = PerfilModel,
    postulacion = PostulacionModel,
  } = {}) {
    this.modelos = { proyecto, colectivo, persona, perfil, postulacion };
  }

  // Proyectos activos agrupados por estado → [{ _id: "Publicado", cantidad: 3 }, { _id: "Cerrado", cantidad: 1 }]
  async contarProyectosPorEstado() {
    return await this.modelos.proyecto.aggregate([
      { $match: ACTIVO },
      { $group: { _id: "$estado", cantidad: { $sum: 1 } } },
    ]);
  }

  // Los que hoy reciben postulaciones: misma regla que la búsqueda de proyectos (BUSCANDO_COLABORACIONES)
  async contarProyectosRecibiendoPostulaciones(ahora = new Date()) {
    return await this.modelos.proyecto.countDocuments({
      estado: EstadoProyecto.PUBLICADO,
      ...ACTIVO,
      ...BUSCANDO_COLABORACIONES(ahora),
    });
  }

  async contarColectivos() {
    return await this.modelos.colectivo.countDocuments({});
  }

  async contarPersonasColaboradoras() {
    return await this.modelos.persona.countDocuments({});
  }

  async contarPerfiles() {
    return await this.modelos.perfil.countDocuments(ACTIVO);
  }

  // Postulaciones agrupadas por estado, y cuántas de cada estado son anónimas
  // → [{ _id: "Aceptada", cantidad: 4, anonimas: 1 }, ...]
  async contarPostulacionesPorEstado() {
    return await this.modelos.postulacion.aggregate([
      {
        $group: {
          _id: "$estado",
          cantidad: { $sum: 1 },
          anonimas: { $sum: { $cond: ["$esAnonima", 1, 0] } },
        },
      },
    ]);
  }

  // Las habilidades que más perfiles activos piden como requeridas, con su título
  // → [{ codigo: "testing_e2e_con_cypress", titulo: "Testing E2E con Cypress", perfiles: 3 }, ...]
  async habilidadesMasPedidas(limite = 5) {
    return await this.modelos.perfil.aggregate([
      { $match: ACTIVO },
      { $unwind: "$habilidadesRequeridas" }, // un documento por cada habilidad requerida de cada perfil
      { $group: { _id: "$habilidadesRequeridas", perfiles: { $sum: 1 } } },
      { $lookup: { from: "habilidades", localField: "_id", foreignField: "_id", as: "habilidad" } },
      { $unwind: "$habilidad" }, // si la habilidad ya no existe, no se muestra
      { $sort: { perfiles: -1, "habilidad.titulo": 1 } }, // a igual cantidad, alfabético: el resultado es siempre el mismo
      { $limit: limite },
      { $project: { _id: 0, codigo: "$habilidad.codigo", titulo: "$habilidad.titulo", perfiles: 1 } },
    ]);
  }
}

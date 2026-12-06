import { NotFoundError } from "../errors/NotFoundError.js";
import { EstadoPostulacion } from "../domain/Postulacion.js";

// Qué cuenta cada evento de la línea de tiempo. El frontend usa estos mismos valores
export const TipoEvento = Object.freeze({
  PROYECTO_CREADO: "PROYECTO_CREADO",
  LOGRO: "LOGRO",
  COLABORACION_ACEPTADA: "COLABORACION_ACEPTADA",
  COLABORACION_CERRADA: "COLABORACION_CERRADA",
});

// Línea de tiempo pública de un colectivo (requerimiento adicional 19): una única lista cronológica con
// los proyectos que creó, los logros (hitos) que cargó y sus colaboraciones: cuándo se aceptó cada una y, si terminó, cuándo se cerró.
// Es pública, así que NUNCA identifica a una persona colaboradora: de una colaboración solo cuenta qué perfil de qué
// proyecto fue, cuándo empezó, cuándo terminó y quién la cerró (el colectivo o la propia persona).
export class TimelineService {
  constructor({ colectivoRepository, proyectoRepository, postulacionRepository }) {
    this.colectivoRepository = colectivoRepository;
    this.proyectoRepository = proyectoRepository;
    this.postulacionRepository = postulacionRepository;
  }

  // Del evento más reciente al más antiguo
  async obtenerLineaDeTiempo(colectivoId) {
    const colectivo = await this.colectivoRepository.buscarColectivoPorId(colectivoId);
    if (!colectivo) throw new NotFoundError(`El colectivo con ID ${colectivoId} no existe`);

    const proyectos = await this.proyectoRepository.buscarDeColectivo(colectivo.id);
    const colaboraciones = await this.postulacionRepository.buscarColaboracionesDeProyectos(proyectos.map((p) => p.id));

    const tituloDe = new Map(proyectos.map((p) => [String(p.id), p.titulo]));
    const eventos = [
      ...proyectos.flatMap((proyecto) => this._eventosDeProyecto(proyecto)),
      ...colaboraciones.flatMap((postulacion) => this._eventosDeColaboracion(postulacion, tituloDe)),
    ].sort((a, b) => b.fecha - a.fecha);

    return { colectivoId: String(colectivo.id), colectivoNombre: colectivo.nombre, eventos };
  }

  _eventosDeProyecto(proyecto) {
    const base = { proyectoId: String(proyecto.id), proyectoTitulo: proyecto.titulo };
    return [
      { tipo: TipoEvento.PROYECTO_CREADO, fecha: proyecto.fechaAlta, ...base },
      ...proyecto.hitosActivos().map((hito) => ({
        tipo: TipoEvento.LOGRO,
        fecha: hito.fecha,
        ...base,
        descripcion: hito.descripcion,
        porcentajeConcrecion: hito.porcentajeConcrecion,
      })),
    ];
  }

  // Una colaboración da un evento cuando se acepta y, si después se dio de baja, otro cuando se cierra
  _eventosDeColaboracion(postulacion, tituloDe) {
    const proyectoId = String(postulacion.proyecto);
    const base = { proyectoId, proyectoTitulo: tituloDe.get(proyectoId), perfilNombre: postulacion.perfil?.nombre };
    const eventos = [{ tipo: TipoEvento.COLABORACION_ACEPTADA, fecha: postulacion.fechaRevision, ...base }];
    if (postulacion.estado === EstadoPostulacion.BAJA) {
      eventos.push({ tipo: TipoEvento.COLABORACION_CERRADA, fecha: postulacion.fechaBaja, ...base, origenBaja: postulacion.origenBaja });
    }
    return eventos;
  }
}

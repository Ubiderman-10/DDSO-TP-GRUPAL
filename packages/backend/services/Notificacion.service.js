import { ValidationError } from "../errors/ValidationError.js";
import { NotFoundError } from "../errors/NotFoundError.js";
import { AppError } from "../errors/AppError.js";

const MAXIMO_DESTINATARIAS = 50;
const MAXIMO_CONTENIDO = 2000;

// Concentra el envío, la replicación por medios externos y la consulta de notificaciones,
// para que Colectivo y Persona colaboradora no tengan que conocer cómo se arman ni se guardan.
export class NotificacionService {
  constructor({
    notificacionRepository,
    colectivoRepository,
    personaColaboradoraRepository,
    perfilRepository,
    proyectoRepository,
    notificadorExterno = null,
  } = {}) {
    if (!notificacionRepository || !colectivoRepository || !personaColaboradoraRepository || !perfilRepository || !proyectoRepository) {
      throw new Error(
        "NotificacionService requiere los repositorios de notificación, colectivo, persona colaboradora, perfil y proyecto",
      );
    }
    this.notificacionRepository = notificacionRepository;
    this.colectivoRepository = colectivoRepository;
    this.personaColaboradoraRepository = personaColaboradoraRepository;
    this.perfilRepository = perfilRepository;
    this.proyectoRepository = proyectoRepository;
    this.notificadorExterno = notificadorExterno;
  }

  // Contacto interno: el colectivo escribe a una o varias personas por un perfil de uno de sus proyectos.
  // El mensaje se replica siempre por los medios externos de cada persona. Cada destinataria se resuelve por separado:
  // si una no acepta mensajería (o no existe) no se le envía, pero eso no frena a las demás.
  // Devuelve cuántos mensajes salieron y el resultado de cada destinataria.
  async contactarColaboradoras({ colectivoId, personaColaboradoraIds, perfilId, contenido }) {
    const destinatarias = this._validarDestinatarias(personaColaboradoraIds);
    this._validarContenido(contenido);
    if (!perfilId || typeof perfilId !== "string") {
      throw new ValidationError("El perfil de interés es obligatorio");
    }

    const colectivo = await this._buscarColectivo(colectivoId);
    const { perfil, proyecto } = await this._buscarPerfilDelColectivo(perfilId, colectivoId);

    const resultados = [];
    for (const personaColaboradoraId of destinatarias) {
      try {
        const notificacion = await this._enviarA({ colectivo, personaColaboradoraId, perfil, proyecto, contenido });
        resultados.push({ personaColaboradoraId, enviado: true, notificacion });
      } catch (error) {
        // Solo los errores de negocio (no acepta mensajería, no existe) se informan por destinataria; cualquier otro corta
        if (!(error instanceof AppError)) throw error;
        resultados.push({ personaColaboradoraId, enviado: false, motivo: error.message });
      }
    }

    return { enviados: resultados.filter((r) => r.enviado).length, resultados };
  }

  async obtenerNotificacionesDeColectivo(colectivoId, { page, pageSize } = {}) {
    await this._buscarColectivo(colectivoId);

    if (page !== undefined || pageSize !== undefined) {
      return await this.notificacionRepository.buscarNotificacionesPorColectivoPaginado({
        colectivoId,
        page,
        pageSize,
      });
    }
    return await this.notificacionRepository.buscarNotificacionesPorColectivo(colectivoId);
  }

  async obtenerNotificacionesDePersona(personaColaboradoraId) {
    const persona = await this.personaColaboradoraRepository.buscarPersonaPorId(personaColaboradoraId);
    if (!persona) {
      throw new NotFoundError("Persona colaboradora no encontrada");
    }

    return await this.notificacionRepository.buscarNotificacionesPorPersona(personaColaboradoraId);
  }

  _validarDestinatarias(personaColaboradoraIds) {
    if (!Array.isArray(personaColaboradoraIds) || personaColaboradoraIds.length === 0) {
      throw new ValidationError("Elegí al menos una persona colaboradora destinataria");
    }
    if (personaColaboradoraIds.some((id) => typeof id !== "string" || !id.trim())) {
      throw new ValidationError("Los ids de las personas destinatarias deben ser textos");
    }
    const unicas = [...new Set(personaColaboradoraIds)];
    if (unicas.length > MAXIMO_DESTINATARIAS) {
      throw new ValidationError(`No se puede escribir a más de ${MAXIMO_DESTINATARIAS} personas a la vez`);
    }
    return unicas;
  }

  _validarContenido(contenido) {
    if (typeof contenido !== "string" || !contenido.trim()) {
      throw new ValidationError("El contenido del mensaje es obligatorio");
    }
    if (contenido.trim().length > MAXIMO_CONTENIDO) {
      throw new ValidationError(`El mensaje no puede tener más de ${MAXIMO_CONTENIDO} caracteres`);
    }
  }

  // El perfil tiene que ser de un proyecto del colectivo que escribe: 404 si no existe, 403 si es de otro.
  // Devuelve también el proyecto, que el mensaje informa
  async _buscarPerfilDelColectivo(perfilId, colectivoId) {
    const perfil = await this.perfilRepository.buscarPerfilPorId(perfilId);
    if (!perfil) {
      throw new NotFoundError(`Perfil con id ${perfilId} no encontrado`);
    }
    const proyectoId = perfil.proyecto?._id ?? perfil.proyecto?.id ?? perfil.proyecto;
    const proyecto = await this.proyectoRepository.buscarProyectoPorId(String(proyectoId));
    if (!proyecto) {
      throw new NotFoundError(`El proyecto del perfil ${perfilId} no existe`);
    }
    proyecto.validarQueEsDelColectivo(colectivoId);
    return { perfil, proyecto };
  }

  async _enviarA({ colectivo, personaColaboradoraId, perfil, proyecto, contenido }) {
    const persona = await this.personaColaboradoraRepository.buscarPersonaPorId(personaColaboradoraId);
    if (!persona) {
      throw new NotFoundError(`Persona colaboradora con id ${personaColaboradoraId} no encontrada`);
    }

    // El dominio de Colectivo valida las reglas de negocio (ej. aceptaMensajeriaInterna)
    // La notificación guarda una copia { id, nombre } del perfil y { id, titulo } del proyecto (ver notificacionSchema).
    // Son documentos de Mongoose y su id es un getter que se perdería al copiarlos: se arman a mano.
    const notificacion = colectivo.contactarColaborador({
      personaColaboradora: persona,
      perfil: { id: perfil.id, nombre: perfil.nombre },
      proyecto: { id: proyecto.id, titulo: proyecto.titulo },
      contenido,
    });

    if (this.notificadorExterno) {
      await this._replicarPorMediosExternos({ notificacion, personaColaboradora: persona, emisorNombre: colectivo.nombre });
    }

    // La notificación vive en su propia colección y referencia al colectivo y a la persona,
    // así que ni uno ni otra se vuelven a guardar
    return await this.notificacionRepository.guardarNotificacion(notificacion);
  }

  async _buscarColectivo(colectivoId) {
    const colectivo = await this.colectivoRepository.buscarColectivoPorId(colectivoId);
    if (!colectivo) {
      throw new NotFoundError(`Colectivo con id ${colectivoId} no encontrado`);
    }
    return colectivo;
  }

  // Se intenta por cada medio de contacto de la persona y solo se registran los que
  // efectivamente se enviaron. Un medio caído no impide la notificación interna ni los demás.
  // Lo que queda en mediosExternosUtilizados es la evidencia del envío que se muestra en las bandejas.
  async _replicarPorMediosExternos({ notificacion, personaColaboradora, emisorNombre }) {
    for (const medio of personaColaboradora.mediosDeContacto ?? []) {
      try {
        await this.notificadorExterno.despachar({
          medioDeContacto: medio,
          contenido: notificacion.contenido,
          emisorNombre,
        });
        notificacion.agregarMedioExternoUtilizado(medio);
      } catch (error) {
        console.warn(`No se pudo replicar la notificación por ${medio.tipo}: ${error.message}`);
      }
    }
  }
}

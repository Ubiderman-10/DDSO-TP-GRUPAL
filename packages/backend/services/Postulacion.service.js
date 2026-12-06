import { Postulacion, OrigenBaja } from "../domain/Postulacion.js";
import { NotFoundError } from "../errors/NotFoundError.js";
import { ConflictError } from "../errors/ConflictError.js";
import { ForbiddenError } from "../errors/ForbiddenError.js";
import { UnprocessableEntityError } from "../errors/UnprocessableEntityError.js";

const idDe = (referencia) => String(referencia?._id ?? referencia?.id ?? referencia);


export class PostulacionService {
  constructor(postulacionRepository, perfilRepository, proyectoRepository, personaColaboradoraRepository) {
    this.postulacionRepository = postulacionRepository;
    this.perfilRepository = perfilRepository;
    this.proyectoRepository = proyectoRepository;
    this.personaColaboradoraRepository = personaColaboradoraRepository;
  }

  static toDTO(postulacion) {
    return {
      id: postulacion.id,
      perfilId: idDe(postulacion.perfil),
      proyectoId: idDe(postulacion.proyecto),
      personaColaboradoraId: idDe(postulacion.personaColaboradora),
      esAnonima: postulacion.esAnonima,
      estado: postulacion.estado,
      fechaPostulacion: postulacion.fechaPostulacion,
      fechaRevision: postulacion.fechaRevision ?? null,
      fechaBaja: postulacion.fechaBaja ?? null,
      origenBaja: postulacion.origenBaja ?? null,
    };
  }

  async postular({ proyectoId, perfilId, personaColaboradoraId }, { esAnonima } = {}) {
    const proyecto = await this._buscarProyecto(proyectoId);
    const perfil = await this._buscarPerfilDeProyecto(proyectoId, perfilId);
    const persona = await this._buscarPersona(personaColaboradoraId);

    proyecto.validarQueAceptaPostulaciones();

    if (!perfil.esCompatibleCon(persona)) {
      throw new UnprocessableEntityError("No podés postularte a este perfil: no tenés ninguna de las habilidades requeridas");
    }

    const historial = await this.postulacionRepository.buscarDePersonaEnProyecto(personaColaboradoraId, proyectoId);
    Postulacion.validarQuePuedePostularse(historial, perfil.id);

    const postulacion = new Postulacion({ perfil, personaColaboradora: persona, esAnonima });
    return PostulacionService.toDTO(await this._guardarPostulacionNueva(postulacion));
  }

  // "Mis postulaciones": además del estado, lo que la persona necesita para reconocer cada una
  async listarPostulacionesDePersona(personaColaboradoraId) {
    const postulaciones = await this.postulacionRepository.buscarDePersona(personaColaboradoraId);
    return postulaciones.map((postulacion) => ({
      ...PostulacionService.toDTO(postulacion),
      perfilNombre: postulacion.perfil?.nombre ?? null,
      proyectoTitulo: postulacion.proyecto?.titulo ?? null,
      colectivoNombre: postulacion.proyecto?.colectivo?.nombre ?? null,
    }));
  }

  // Lista las postulaciones de un perfil para el colectivo dueño del proyecto
  // Sanitiza los datos de la persona para no filtrar medios de contacto ni datos si es anónima (a menos que esté aceptada)
  async listarPostulacionesDePerfil({ proyectoId, perfilId, colectivoId }) {
    const proyecto = await this._buscarProyecto(proyectoId);
    proyecto.validarQueEsDelColectivo(colectivoId);

    await this._buscarPerfilDeProyecto(proyectoId, perfilId);

    const postulaciones = await this.postulacionRepository.buscarDePerfil(perfilId);
    return postulaciones.map((postulacion) => {
      const persona = postulacion.personaColaboradora;
      const dto = PostulacionService.toDTO(postulacion);

      let colaborador = null;
      if (persona) {
        colaborador = {
          id: persona.id || persona._id?.toString(),
          nombre: persona.nombre,
          apellido: persona.apellido,
          nombreFantasia: persona.nombreFantasia,
          pronombres: persona.pronombres,
          presentacion: persona.presentacion,
          habilidades: persona.habilidades?.map((h) => ({
            codigo: h.codigo,
            titulo: h.titulo,
            descripcion: h.descripcion,
          })) ?? [],
        };
      }

      return {
        ...dto,
        colaborador,
      };
    });
  }

  // Dos aceptaciones simultáneas sobre el último cupo pasarían las dos el control previo (las dos cuentan las
  // aceptadas antes de que la otra se escriba). Por eso, después de aceptar se vuelve a contar: si quedaron más que
  // el límite, se deshace y responde 409. Cada una cuenta DESPUÉS de escribirse, así que al menos una ve a la otra
  // y es imposible que se queden las dos. En el peor caso (mismo milisegundo) se deshacen ambas y hay que reintentar,
  // pero nunca se supera el límite.
  async aceptar({ postulacionId, colectivoId }) {
    const postulacion = await this._buscarPostulacionDelColectivo(postulacionId, colectivoId);

    // El dominio valida la transición (solo desde PENDIENTE) y fija la fecha de revisión. Es sobre la copia leída:
    // lo que se guarda es la operación atómica de abajo, no este objeto.
    postulacion.aceptar();

    // Con el proyecto cerrado (o con su fecha de cierre ya cumplida, aunque el cierre automático todavía no haya corrido) no se acepta
    const proyecto = await this._buscarProyecto(idDe(postulacion.proyecto));
    proyecto.validarQueSePuedenAceptarPostulaciones();

    const perfil = await this._buscarPerfil(idDe(postulacion.perfil));
    if (perfil.tieneLimiteDeColaboraciones()) {
      // Control previo: en el caso normal (sin carrera) da el error claro sin escribir nada
      const aceptadas = await this.postulacionRepository.contarAceptadasDePerfil(perfil.id);
      if (perfil.limiteAlcanzado(aceptadas)) throw this._limiteAlcanzado(perfil);
    }

    // Solo pasa a ACEPTADA si en la base sigue PENDIENTE: si otra pestaña la revisó mientras tanto, no la pisa
    const aceptada = await this.postulacionRepository.aceptarSiSiguePendiente(postulacion.id, postulacion.fechaRevision);
    if (!aceptada) {
      throw new ConflictError("La postulación ya no está pendiente: fue revisada mientras tanto. Actualizá la página");
    }

    if (perfil.tieneLimiteDeColaboraciones()) {
      const aceptadasDespues = await this.postulacionRepository.contarAceptadasDePerfil(perfil.id);
      if (aceptadasDespues > perfil.limiteColaboraciones) {
        await this.postulacionRepository.deshacerAceptacion(postulacion.id);
        throw this._limiteAlcanzado(perfil);
      }
    }

    return PostulacionService.toDTO(aceptada);
  }

  _limiteAlcanzado(perfil) {
    const limite = perfil.limiteColaboraciones;
    return new ConflictError(`Se alcanzó el límite de colaboraciones para este perfil (${limite} de ${limite})`);
  }

  async rechazar({ postulacionId, colectivoId }) {
    const postulacion = await this._buscarPostulacionDelColectivo(postulacionId, colectivoId);

    postulacion.rechazar();
    return PostulacionService.toDTO(await this.postulacionRepository.guardarPostulacion(postulacion));
  }

  async retirarPostulacion({ postulacionId, personaColaboradoraId }) {
    const postulacion = await this._buscarPostulacion(postulacionId);

    if (personaColaboradoraId === undefined || personaColaboradoraId === null
      || idDe(postulacion.personaColaboradora) !== String(personaColaboradoraId)) {
      throw new ForbiddenError("Solo la persona que se postuló puede retirar su postulación");
    }

    postulacion.darDeBaja(OrigenBaja.PERSONA_COLABORADORA);
    return PostulacionService.toDTO(await this.postulacionRepository.guardarPostulacion(postulacion));
  }

  async desasociarPersona({ postulacionId, colectivoId }) {
    const postulacion = await this._buscarPostulacionDelColectivo(postulacionId, colectivoId);

    postulacion.darDeBaja(OrigenBaja.COLECTIVO);
    return PostulacionService.toDTO(await this.postulacionRepository.guardarPostulacion(postulacion));
  }

  async _guardarPostulacionNueva(postulacion) {
    try {
      return await this.postulacionRepository.guardarPostulacion(postulacion);
    } catch (error) {
      if (error?.code === 11000) {
        throw new ConflictError("Ya tenés una postulación pendiente o aceptada para este perfil");
      }
      throw error;
    }
  }

  async _buscarPostulacion(postulacionId) {
    const postulacion = await this.postulacionRepository.buscarPostulacionPorId(postulacionId);
    if (!postulacion) throw new NotFoundError(`La postulación con ID ${postulacionId} no existe`);
    return postulacion;
  }

  async _buscarPostulacionDelColectivo(postulacionId, colectivoId) {
    const postulacion = await this._buscarPostulacion(postulacionId);
    const proyecto = await this._buscarProyecto(idDe(postulacion.proyecto));
    proyecto.validarQueEsDelColectivo(colectivoId);
    return postulacion;
  }

  async _buscarProyecto(proyectoId) {
    const proyecto = await this.proyectoRepository.buscarProyectoPorId(proyectoId);
    if (!proyecto) throw new NotFoundError(`El proyecto con ID ${proyectoId} no existe`);
    return proyecto;
  }

  async _buscarPerfilDeProyecto(proyectoId, perfilId) {
    const perfil = await this.perfilRepository.buscarPerfilDeProyecto(proyectoId, perfilId);
    if (!perfil) throw new NotFoundError(`El perfil con ID ${perfilId} no existe en este proyecto`);
    return perfil;
  }

  async _buscarPerfil(perfilId) {
    const perfil = await this.perfilRepository.buscarPerfilPorId(perfilId);
    if (!perfil) throw new NotFoundError(`El perfil con ID ${perfilId} no existe`);
    return perfil;
  }

  async _buscarPersona(personaColaboradoraId) {
    const persona = await this.personaColaboradoraRepository.buscarPersonaPorId(personaColaboradoraId);
    if (!persona) throw new NotFoundError(`La persona colaboradora con ID ${personaColaboradoraId} no existe`);
    return persona;
  }
}

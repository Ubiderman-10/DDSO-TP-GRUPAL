import { Proyecto } from "../domain/Proyecto.js";
import { Hito } from "../domain/Hito.js";
import { ordenarPorCoincidencia } from "./ordenDeBusqueda.js";
import { NotFoundError } from "../errors/NotFoundError.js";
import { PerfilService } from "./Perfil.service.js";

export class ProyectoService {
  constructor(proyectoRepository, colectivoRepository, personaColaboradoraRepository, perfilRepository, postulacionRepository) {
    this.proyectoRepository = proyectoRepository;
    this.colectivoRepository = colectivoRepository;
    this.personaColaboradoraRepository = personaColaboradoraRepository;
    this.perfilRepository = perfilRepository;
    this.postulacionRepository = postulacionRepository;
  }

  toDTO(proyecto) {
    return {
      id: proyecto.id,
      titulo: proyecto.titulo,
      descripcion: proyecto.descripcion,
      colectivoId: proyecto.colectivo?.id,
      colectivoNombre: proyecto.colectivo?.nombre,
      estado: proyecto.estado,
      fechaAlta: proyecto.fechaAlta,
      fechaCierre: proyecto.fechaCierre,
      fechaCierreProgramada: proyecto.fechaCierreProgramada ?? null,
      porcentajeFinalizado: proyecto.porcentajeFinalizado(),
      busquedaAbierta: proyecto.busquedaAbierta,
      busquedaAbiertaHasta: proyecto.busquedaAbiertaHasta,
      // Calculado al momento de la consulta: tiene en cuenta el estado y la fecha límite
      aceptaPostulaciones: proyecto.aceptaPostulaciones(),
      enlaceSistemaEnFuncionamiento: proyecto.enlaceSistemaEnFuncionamiento,
      enlaceCodigoFuente: proyecto.enlaceCodigoFuente,
      perfiles: (proyecto.perfiles ?? []).map((perfil) => PerfilService.toDTO(perfil)),
      hitos: proyecto.hitosActivos().map((hito) => this.hitoToDTO(hito)),
    };
  }

  // El hito está embebido en el proyecto, por eso se serializa acá
  hitoToDTO(hito) {
    return {
      id: hito.id,
      descripcion: hito.descripcion,
      porcentajeConcrecion: hito.porcentajeConcrecion,
      fecha: hito.fecha,
    };
  }

  async crearProyecto({ titulo, descripcion, colectivoId, enlaceSistemaEnFuncionamiento, enlaceCodigoFuente, busquedaAbierta, busquedaAbiertaHasta, fechaCierreProgramada }) {
    const colectivo = await this.colectivoRepository.buscarColectivoPorId(colectivoId);
    if (!colectivo) throw new NotFoundError(`El colectivo con ID ${colectivoId} no existe`);

    const proyecto = new Proyecto({ titulo, descripcion, colectivo });
    proyecto.actualizarDatos({ enlaceSistemaEnFuncionamiento, enlaceCodigoFuente });
    proyecto.actualizarBusqueda({ busquedaAbierta, busquedaAbiertaHasta });
    proyecto.programarCierre(fechaCierreProgramada);

    const guardado = await this.proyectoRepository.guardarProyecto(proyecto);
    // Solo el id: el proyecto guardado referencia a su colectivo y guardarlo entero armaría un ciclo
    colectivo.agregarProyecto(guardado.id);
    await this.colectivoRepository.guardarColectivo(colectivo);
    return this.obtenerProyecto(guardado.id);
  }

  async actualizarProyecto({ proyectoId, colectivoId }, { titulo, descripcion, enlaceSistemaEnFuncionamiento, enlaceCodigoFuente, busquedaAbierta, busquedaAbiertaHasta, fechaCierreProgramada }) {
    const proyecto = await this._buscarProyectoDelColectivo(proyectoId, colectivoId);
    proyecto.actualizarDatos({ titulo, descripcion, enlaceSistemaEnFuncionamiento, enlaceCodigoFuente });
    proyecto.actualizarBusqueda({ busquedaAbierta, busquedaAbiertaHasta });
    proyecto.programarCierre(fechaCierreProgramada);
    return this.toDTO(await this.proyectoRepository.guardarProyecto(proyecto));
  }

  async cerrarProyecto({ proyectoId, colectivoId }) {
    const proyecto = await this._buscarProyectoDelColectivo(proyectoId, colectivoId);
    return this.toDTO(await this._cerrar(proyecto));
  }

  // Cierre automático (req. adicional 10): cierra los proyectos cuya fecha de cierre programada ya se cumplió, con las
  // mismas consecuencias que el cierre manual. Lo corre el planificador (jobs/CierreAutomatico.job.js). Devuelve cuántos cerró.
  // Si uno falla se loguea y sigue con los demás: como ese sigue publicado, el próximo pasaje lo reintenta
  async cerrarProyectosVencidos(ahora = new Date()) {
    const vencidos = await this.proyectoRepository.buscarVencidosParaCerrar(ahora);
    let cerrados = 0;
    for (const proyecto of vencidos) {
      try {
        await this._cerrar(proyecto, ahora);
        cerrados++;
      } catch (error) {
        console.error(`No se pudo cerrar automáticamente el proyecto ${proyecto.id}:`, error);
      }
    }
    return cerrados;
  }

  // Lo que pasa al cerrar un proyecto, sea a mano o automático
  async _cerrar(proyecto, ahora = new Date()) {
    proyecto.cerrarProyecto(ahora);
    const cerrado = await this.proyectoRepository.guardarProyecto(proyecto);
    // Un proyecto cerrado ya no recibe colaboraciones: las postulaciones que seguían pendientes se rechazan
    await this.postulacionRepository.rechazarPendientesDeProyecto(proyecto.id);
    return cerrado;
  }

  async eliminarProyecto({ proyectoId, colectivoId }) {
    const proyecto = await this._buscarProyectoDelColectivo(proyectoId, colectivoId);
    // Baja lógica, sin transacciones: primero los perfiles (hijos) y después el proyecto, así un corte
    // a mitad de camino deja un proyecto sin perfiles y no perfiles huérfanos
    await this.perfilRepository.softDeleteDeProyecto(proyecto.id);
    if (!(await this.proyectoRepository.softDelete(proyecto.id))) {
      throw new NotFoundError(`El proyecto con ID ${proyectoId} no existe`);
    }

    // Por último se saca la referencia que guarda el colectivo, para que no quede un id colgado
    const colectivo = await this.colectivoRepository.buscarColectivoPorId(proyecto.colectivo?.id ?? proyecto.colectivo);
    if (colectivo) {
      colectivo.quitarProyecto(proyecto.id);
      await this.colectivoRepository.guardarColectivo(colectivo);
    }

    // Lo último: las postulaciones pendientes se rechazan. Las aceptadas se conservan (son el historial de quien colaboró)
    await this.postulacionRepository.rechazarPendientesDeProyecto(proyecto.id);
  }

  async listarProyectos({ page, pageSize, texto } = {}) {
    const resultado = await this.proyectoRepository.buscarProyectosPaginado({ page, pageSize, texto });
    return { ...resultado, items: resultado.items.map((p) => this.toDTO(p)) };
  }

  // Solo el detalle del proyecto trae quién ocupa cada perfil (las colaboraciones aceptadas): es lo que se ve en su página
  async obtenerProyecto(proyectoId) {
    const proyecto = await this._buscarProyecto(proyectoId);
    const aceptadas = await this.postulacionRepository.buscarAceptadasDeProyecto(proyecto.id);
    const dto = this.toDTO(proyecto);
    return { ...dto, perfiles: dto.perfiles.map((perfil) => ({ ...perfil, ocupantes: this._ocupantesDe(perfil.id, aceptadas) })) };
  }

  // Una colaboración anónima figura, pero no dice quién la hace
  _ocupantesDe(perfilId, aceptadas) {
    return aceptadas
      .filter((aceptada) => String(aceptada.perfilId) === String(perfilId))
      .map(({ esAnonima, personaColaboradora }) => esAnonima
        ? { anonima: true }
        : { anonima: false, personaColaboradoraId: String(personaColaboradora.id), nombre: this._nombreVisible(personaColaboradora) });
  }

  // --- Hitos ---
  async listarHitos(proyectoId) {
    const proyecto = await this._buscarProyecto(proyectoId);
    return proyecto.hitosActivos().sort((a, b) => a.fecha - b.fecha).map((hito) => this.hitoToDTO(hito));
  }

  async obtenerHito(proyectoId, hitoId) {
    const proyecto = await this._buscarProyecto(proyectoId);
    return this.hitoToDTO(proyecto.buscarHito(hitoId));
  }

  async agregarHito({ proyectoId, colectivoId }, { descripcion, porcentajeConcrecion, fecha }) {
    const proyecto = await this._buscarProyectoDelColectivo(proyectoId, colectivoId);
    const hito = proyecto.agregarHito(new Hito({ descripcion, porcentajeConcrecion, fecha, proyecto }));
    await this.proyectoRepository.guardarProyecto(proyecto);
    return this.hitoToDTO(hito);
  }

  async actualizarHito({ proyectoId, hitoId, colectivoId }, cambios) {
    const proyecto = await this._buscarProyectoDelColectivo(proyectoId, colectivoId);
    const hito = proyecto.editarHito(hitoId, cambios);
    await this.proyectoRepository.guardarProyecto(proyecto);
    return this.hitoToDTO(hito);
  }

  async eliminarHito({ proyectoId, hitoId, colectivoId }) {
    const proyecto = await this._buscarProyectoDelColectivo(proyectoId, colectivoId);
    proyecto.eliminarHito(hitoId);
    await this.proyectoRepository.guardarProyecto(proyecto);
  }

  _nombreVisible(persona) {
    return persona.nombreFantasia || `${persona.nombre || ""} ${persona.apellido || ""}`.trim();
  }

  // Para toda operación que modifica: primero que exista (404) y después que quien opera sea el dueño (403)
  async _buscarProyectoDelColectivo(proyectoId, colectivoId) {
    const proyecto = await this._buscarProyecto(proyectoId);
    proyecto.validarQueEsDelColectivo(colectivoId);
    return proyecto;
  }

  async _buscarProyecto(proyectoId) {
    const proyecto = await this.proyectoRepository.buscarProyectoPorId(proyectoId);
    if (!proyecto) throw new NotFoundError(`El proyecto con ID ${proyectoId} no existe`);
    return proyecto;
  }

  // --- Búsquedas ---
  // Proyectos abiertos con perfiles a los que la persona puede aportar: tiene al menos una de las habilidades requeridas
  // (la misma regla que valida la postulación). Los proyectos van de los más recientes a los más antiguos; dentro de cada
  // uno, primero los perfiles con coincidencia TOTAL y después los que suman más habilidades opcionales.
  // Filtros opcionales: texto (título o descripción del proyecto), habilidades (códigos: el perfil tiene que pedir al menos una),
  // unidadCompromiso, modalidad y orden por fecha de alta del proyecto ("recientes" por defecto, o "antiguos").
  // `habilidad` (un solo código) se sigue aceptando por compatibilidad.
  async buscarProyectosParaPersonaColaboradora(personaColaboradoraId, { texto, habilidad, habilidades = [], unidadCompromiso, modalidad, orden } = {}) {
    const codigos = [...habilidades, ...(habilidad ? [habilidad] : [])];
    const personaColaboradora = await this.personaColaboradoraRepository.buscarPersonaPorId(personaColaboradoraId);
    if (!personaColaboradora) {
      throw new NotFoundError(`La persona colaboradora con ID ${personaColaboradoraId} no existe`);
    }

    const habilidadIds = personaColaboradora.habilidades.map((h) => h.id);
    const perfiles = await this.perfilRepository.buscarPerfilesConAlgunaRequerida(habilidadIds, { texto, unidadCompromiso, modalidad });

    // Un perfil sin proyecto pertenece a un proyecto que no recibe postulaciones (cerrado, eliminado o sin búsqueda abierta)
    // o que no coincide con el texto: el populate solo trae los que sí
    const encontrados = perfiles
      .filter((perfil) => perfil.proyecto && perfil.esCompatibleCon(personaColaboradora))
      .filter((perfil) => codigos.length === 0 || codigos.some((codigo) => this._usaHabilidad(perfil, codigo)));

    const aceptadas = await this.postulacionRepository.contarAceptadasPorPerfil(encontrados.map((perfil) => perfil.id));

    const grupos = new Map();
    for (const perfil of encontrados) {
      const grupo = grupos.get(String(perfil.proyecto.id)) ?? { proyecto: perfil.proyecto, perfiles: [] };
      grupo.perfiles.push(perfil);
      grupos.set(String(perfil.proyecto.id), grupo);
    }

    return [...grupos.values()]
      .sort((a, b) => (orden === "antiguos" ? -1 : 1) * (new Date(b.proyecto.fechaAlta) - new Date(a.proyecto.fechaAlta)))
      .map(({ proyecto, perfiles: delProyecto }) => this._resultadoDeBusqueda(
        proyecto,
        ordenarPorCoincidencia(delProyecto, (perfil) => [perfil, personaColaboradora])
          .map((perfil) => this._perfilEncontrado(perfil, personaColaboradora, aceptadas.get(String(perfil.id)) ?? 0)),
      ));
  }

  _usaHabilidad(perfil, codigo) {
    return [...perfil.habilidadesRequeridas, ...(perfil.habilidadesOpcionales ?? [])].some((h) => h.codigo === codigo);
  }

  // El perfil, más lo que la búsqueda le agrega para esta persona: qué tanto encaja, qué le falta y cuántos lugares quedan
  _perfilEncontrado(perfil, personaColaboradora, cantidadAceptadas) {
    return {
      ...PerfilService.toDTO(perfil),
      coincidencia: perfil.coincidenciaCon(personaColaboradora),
      habilidadesFaltantes: perfil.habilidadesFaltantesDe(personaColaboradora).map(({ codigo, titulo }) => ({ codigo, titulo })),
      cantidadAceptadas,
      cuposDisponibles: perfil.cuposDisponibles(cantidadAceptadas),
    };
  }

  // Resumen del proyecto para las búsquedas: no incluye datos de otras personas
  _resultadoDeBusqueda(proyecto, perfilesCompatibles) {
    return {
      id: proyecto.id,
      titulo: proyecto.titulo,
      descripcion: proyecto.descripcion,
      colectivoId: proyecto.colectivo?.id,
      colectivoNombre: proyecto.colectivo?.nombre,
      fechaAlta: proyecto.fechaAlta,
      busquedaAbiertaHasta: proyecto.busquedaAbiertaHasta ?? null,
      enlaceSistemaEnFuncionamiento: proyecto.enlaceSistemaEnFuncionamiento,
      enlaceCodigoFuente: proyecto.enlaceCodigoFuente,
      perfilesCompatibles,
    };
  }
}
import { UnprocessableEntityError } from "../errors/UnprocessableEntityError.js";
import { ConflictError } from "../errors/ConflictError.js";
import { ForbiddenError } from "../errors/ForbiddenError.js";
import { NotFoundError } from "../errors/NotFoundError.js";

export const EstadoProyecto = Object.freeze({
  PUBLICADO: "Publicado",
  CERRADO: "Cerrado",
});

export class Proyecto {
  constructor({ titulo, descripcion, colectivo }) {
    // Igual que en actualizarDatos: tienen que ser texto (un número o un objeto no vale) y no estar en blanco
    if (typeof titulo !== "string" || !titulo.trim() || typeof descripcion !== "string" || !descripcion.trim()) {
      throw new UnprocessableEntityError("El proyecto debe tener un titulo y una descripcion");
    }
    if (!colectivo) {
      throw new UnprocessableEntityError("El proyecto debe tener un colectivo asignado");
    }

    this.titulo = titulo;
    this.descripcion = descripcion;
    this.colectivo = colectivo;

    this.estado = EstadoProyecto.PUBLICADO;
    this.fechaAlta = new Date();
    this.fechaCierre = null;
    this.fechaCierreProgramada = null;
    this.busquedaAbierta = false;
    this.busquedaAbiertaHasta = null;
    this.enlaceSistemaEnFuncionamiento = null;
    this.enlaceCodigoFuente = null;
    this.perfiles = [];
    this.hitos = [];
  }

  // Es el mismo cierre para el manual y el automático (req. adicional 10): el service rechaza las pendientes
  cerrarProyecto(ahora = new Date()) {
    if (this.proyectoCerrado()) {
      throw new ConflictError("El proyecto ya está cerrado");
    }
    this.estado = EstadoProyecto.CERRADO;
    this.fechaCierre = ahora;
    // Ya se cerró: la fecha de cierre programada deja de tener sentido
    this.fechaCierreProgramada = null;
    // Un proyecto cerrado no recibe postulaciones: se cierra también la búsqueda
    this.busquedaAbierta = false;
    this.busquedaAbiertaHasta = null;
  }

  proyectoCerrado() {
    return this.estado === EstadoProyecto.CERRADO;
  }

  // --- Cierre automático ---
  // undefined: no viene en el cambio. null: quita la fecha de cierre programada. Acepta un Date o un texto con fecha.
  // Tiene que ser posterior a este momento: una fecha que ya pasó cerraría el proyecto en el acto, y para eso está cerrarProyecto
  programarCierre(fecha, ahora = new Date()) {
    if (fecha === undefined) return;
    if (fecha === null) {
      this.fechaCierreProgramada = null;
      return;
    }
    const comoDate = fecha instanceof Date ? fecha : new Date(fecha);
    if ((!(fecha instanceof Date) && typeof fecha !== "string") || Number.isNaN(comoDate.getTime())) {
      throw new UnprocessableEntityError("La fecha de cierre automático no es válida");
    }
    if (this.proyectoCerrado()) {
      throw new ConflictError("No se puede programar el cierre de un proyecto que ya está cerrado");
    }
    if (comoDate <= ahora) {
      throw new UnprocessableEntityError("La fecha de cierre automático tiene que ser posterior al momento actual");
    }
    this.fechaCierreProgramada = comoDate;
  }

  cierreProgramadoCumplido(ahora = new Date()) {
    return this.fechaCierreProgramada !== null && this.fechaCierreProgramada !== undefined && ahora >= this.fechaCierreProgramada;
  }

  // Sigue publicado pero su fecha de cierre ya se cumplió: es lo que busca el cierre automático
  debeCerrarseAutomaticamente(ahora = new Date()) {
    return !this.proyectoCerrado() && this.cierreProgramadoCumplido(ahora);
  }

  actualizarDatos({ titulo, descripcion, enlaceSistemaEnFuncionamiento, enlaceCodigoFuente } = {}) {
      const candidatos = {
        titulo: [titulo, "El título debe ser un texto válido"],
        descripcion: [descripcion, "La descripción debe ser un texto válido"],
        enlaceSistemaEnFuncionamiento: [
          enlaceSistemaEnFuncionamiento,
          "El enlace al sistema en funcionamiento debe ser un texto válido",
          "El enlace al sistema en funcionamiento debe ser una URL http o https válida",
        ],
        enlaceCodigoFuente: [
          enlaceCodigoFuente,
          "El enlace al código fuente debe ser un texto válido",
          "El enlace al código fuente debe ser una URL http o https válida",
        ],
      };

      const validados = {};
      for (const [campo, [valor, mensajeSiEsInvalido, mensajeSiNoEsUrl]] of Object.entries(candidatos)) {
        if (valor === undefined) continue;
        // null borra un enlace (sólo los enlaces son opcionales: título y descripción no)
        if (valor === null && mensajeSiNoEsUrl) {
          validados[campo] = null;
          continue;
        }
        if (typeof valor !== "string" || !valor.trim()) {
          throw new UnprocessableEntityError(mensajeSiEsInvalido);
        }
        if (mensajeSiNoEsUrl && !this._esUrlHttp(valor.trim())) {
          throw new UnprocessableEntityError(mensajeSiNoEsUrl);
        }
        validados[campo] = valor.trim();
      }

      Object.assign(this, validados);
    }

  // El colectivo puede venir poblado (un documento), como ObjectId suelto o como un objeto de dominio:
  // se compara siempre por el valor del id, nunca por .id (en un ObjectId son los bytes crudos).
  // Si no se indica quién opera, se rechaza: ante la duda, no se deja pasar.
  validarQueEsDelColectivo(colectivoId) {
    const dueño = this.colectivo?._id ?? this.colectivo?.id ?? this.colectivo;
    const sinDatos = colectivoId === undefined || colectivoId === null || dueño === undefined || dueño === null;
    if (sinDatos || String(dueño) !== String(colectivoId)) {
      throw new ForbiddenError("Solo el colectivo dueño del proyecto puede realizar esta acción");
    }
  }

  // --- Búsqueda de colaboraciones ---
  // undefined significa "no viene en el cambio"; null en busquedaAbiertaHasta significa "sin fecha límite".
  // Si se cierra la búsqueda sin indicar fecha, la fecha límite anterior se descarta.
  actualizarBusqueda({ busquedaAbierta, busquedaAbiertaHasta } = {}) {
    if (busquedaAbierta !== undefined && typeof busquedaAbierta !== "boolean") {
      throw new UnprocessableEntityError("El valor de busquedaAbierta debe ser un booleano true o false");
    }

    const abierta = busquedaAbierta ?? this.busquedaAbierta;
    let hasta = this.busquedaAbiertaHasta;

    if (busquedaAbiertaHasta !== undefined) {
      hasta = this._validarFechaLimite(busquedaAbiertaHasta);
    } else if (!abierta) {
      hasta = null;
    }

    if (hasta !== null && !abierta) {
      throw new UnprocessableEntityError("No se puede indicar una fecha límite si la búsqueda de colaboraciones no está abierta");
    }
    if (abierta && this.proyectoCerrado()) {
      throw new ConflictError("No se puede abrir la búsqueda de colaboraciones de un proyecto cerrado");
    }

    this.busquedaAbierta = abierta;
    this.busquedaAbiertaHasta = hasta;
  }

  // Acepta un Date o un texto con fecha (como llega en el JSON); null borra la fecha límite
  _validarFechaLimite(fecha, ahora = new Date()) {
    if (fecha === null) return null;
    const comoDate = fecha instanceof Date ? fecha : new Date(fecha);
    if ((!(fecha instanceof Date) && typeof fecha !== "string") || Number.isNaN(comoDate.getTime())) {
      throw new UnprocessableEntityError("La fecha límite de la búsqueda no es válida");
    }
    
    // Se compara contra el inicio del día
    const inicioDeHoy = new Date(Date.UTC(ahora.getUTCFullYear(), ahora.getUTCMonth(), ahora.getUTCDate()));
    if (comoDate < inicioDeHoy) {
      throw new UnprocessableEntityError("La fecha límite de la búsqueda no puede ser anterior a hoy");
    }
    return comoDate;
  }

  busquedaVencida(ahora = new Date()) {
    return this.busquedaAbiertaHasta !== null && this.busquedaAbiertaHasta !== undefined && ahora > this.busquedaAbiertaHasta;
  }

  aceptaPostulaciones(ahora = new Date()) {
    return !this.proyectoCerrado() && !this.cierreProgramadoCumplido(ahora) && this.busquedaAbierta === true && !this.busquedaVencida(ahora);
  }

  // Para quien necesite el motivo concreto del rechazo (por ejemplo, al crear una postulación)
  validarQueAceptaPostulaciones(ahora = new Date()) {
    if (this.proyectoCerrado()) {
      throw new ConflictError("No se pueden registrar postulaciones en un proyecto cerrado");
    }
    // El cierre automático corre cada tanto: desde que se cumple la fecha, el proyecto ya no recibe postulaciones aunque todavía no se haya cerrado
    if (this.cierreProgramadoCumplido(ahora)) {
      throw new ConflictError("El proyecto alcanzó su fecha de cierre: no se pueden registrar postulaciones");
    }
    if (!this.busquedaAbierta) {
      throw new ConflictError("La búsqueda de colaboraciones de este proyecto no está abierta");
    }
    if (this.busquedaVencida(ahora)) {
      throw new ConflictError("La búsqueda de colaboraciones de este proyecto ya venció");
    }
  }

  // Para aceptar una postulación no hace falta que la búsqueda esté abierta (el colectivo puede cerrarla y seguir revisando),
  // pero sí que el proyecto siga en pie
  validarQueSePuedenAceptarPostulaciones(ahora = new Date()) {
    if (this.proyectoCerrado()) {
      throw new ConflictError("El proyecto está cerrado: no se pueden aceptar postulaciones");
    }
    if (this.cierreProgramadoCumplido(ahora)) {
      throw new ConflictError("El proyecto alcanzó su fecha de cierre: no se pueden aceptar postulaciones");
    }
  }

  // --- Perfiles ---
  agregarPerfil(perfil) {
    if (this.proyectoCerrado()) {
      throw new ConflictError("No se puede agregar un perfil a un proyecto cerrado");
    }
    this.perfiles.push(perfil);
  }

  buscarPerfil(perfilId) {
    const perfil = this.perfiles.find((p) => p.id === perfilId);
    if (!perfil) {
      throw new NotFoundError(`El perfil con ID ${perfilId} no existe en este proyecto`);
    }
    return perfil;
  }

  eliminarPerfil(perfilId) {
    const existia = this.buscarPerfil(perfilId);
    this.perfiles = this.perfiles.filter((p) => p.id !== existia.id);
  }

  // --- Hitos ---
  agregarHito(hito) {
    if (this.proyectoCerrado()) {
      throw new ConflictError("No se puede agregar un hito a un proyecto cerrado");
    }
    this.hitos.push(hito);
    return this.hitos[this.hitos.length - 1];
  }

  // Baja lógica: un hito eliminado sigue guardado pero deja de verse
  hitosActivos() {
    return this.hitos.filter((h) => !h.eliminado);
  }
  // % finalizado del proyecto: el mayor porcentaje de avance entre sus hitos activos (0 si todavía no tiene)
  porcentajeFinalizado() {
    return this.hitosActivos().reduce((maximo, hito) => Math.max(maximo, hito.porcentajeConcrecion), 0);
  }

  buscarHito(hitoId) {
    const hito = this.hitosActivos().find((h) => h.id === hitoId);
    if (!hito) {
      throw new NotFoundError(`El hito con ID ${hitoId} no existe en este proyecto`);
    }
    return hito;
  }

  editarHito(hitoId, cambios) {
    if (this.proyectoCerrado()) {
      throw new ConflictError("No se puede modificar un hito de un proyecto cerrado");
    }
    const hito = this.buscarHito(hitoId);
    // Solo "undefined" significa que el campo no viene: un null es un valor y el hito lo rechaza (422), no se ignora en silencio
    const valorOActual = (nuevo, actual) => (nuevo === undefined ? actual : nuevo);
    hito.actualizar({
      descripcion: valorOActual(cambios.descripcion, hito.descripcion),
      porcentajeConcrecion: valorOActual(cambios.porcentajeConcrecion, hito.porcentajeConcrecion),
      fecha: valorOActual(cambios.fecha, hito.fecha),
    });
    return hito;
  }

  eliminarHito(hitoId) {
    if (this.proyectoCerrado()) {
      throw new ConflictError("No se puede eliminar un hito de un proyecto cerrado");
    }
    this.buscarHito(hitoId).eliminado = true;
  }

  _esUrlHttp(texto) {
    try {
      const { protocol } = new URL(texto);
      return protocol === "http:" || protocol === "https:";
    } catch {
      return false;
    }
  }
}
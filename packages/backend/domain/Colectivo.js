import { TipoDeColectivo } from "./TipoDeColectivo.js";
import { Pais } from "./Pais.js";
import { Provincia } from "./Provincia.js";
import { ValidationError } from "../errors/ValidationError.js";
import { Notificacion } from "./Notificacion.js";

export class Colectivo {
  constructor({
    id = null,
    nombre,
    descripcion,
    tipo,
    pais = null,
    provincia = null,
    ciudad = null,
    proyectos = [],
    notificacionesEnviadas = [],
  } = {}) {
    if (typeof nombre !== "string" || !nombre.trim()) {
      throw new ValidationError("El nombre del colectivo es obligatorio y debe ser un texto no vacío");
    }

    if (typeof descripcion !== "string" || !descripcion.trim()) {
      throw new ValidationError("La descripción del colectivo es obligatoria y debe ser un texto no vacío");
    }

    if (!tipo || !(tipo instanceof TipoDeColectivo)) {
      throw new ValidationError("El tipo de colectivo es obligatorio y debe ser una instancia de TipoDeColectivo");
    }

    if (pais !== null && !(pais instanceof Pais)) {
      throw new ValidationError("El país debe ser una instancia de Pais");
    }

    if (provincia !== null && !(provincia instanceof Provincia)) {
      throw new ValidationError("La provincia debe ser una instancia de Provincia");
    }

    if (ciudad !== null && (typeof ciudad !== "string" || !ciudad.trim())) {
      throw new ValidationError("La ciudad debe ser un texto válido");
    }

    this.id = id;
    this.nombre = nombre.trim();
    this.descripcion = descripcion.trim();
    this.tipo = tipo;
    this.pais = pais;
    this.provincia = provincia;
    this.ciudad = ciudad ? ciudad.trim() : null;
    this.proyectos = Array.isArray(proyectos) ? [...proyectos] : [];
    
    this.notificacionesEnviadas = Array.isArray(notificacionesEnviadas)
      ? [...notificacionesEnviadas]
      : [];
  }

  actualizarDatos({ nombre, descripcion, tipo, pais, provincia, ciudad } = {}) {
    if (nombre !== undefined) {
      if (typeof nombre !== "string" || !nombre.trim()) {
        throw new ValidationError("El nombre del colectivo debe ser un texto no vacío");
      }
      this.nombre = nombre.trim();
    }

    if (descripcion !== undefined) {
      if (typeof descripcion !== "string" || !descripcion.trim()) {
        throw new ValidationError("La descripción del colectivo debe ser un texto no vacío");
      }
      this.descripcion = descripcion.trim();
    }

    if (tipo !== undefined) {
      if (!tipo || !(tipo instanceof TipoDeColectivo)) {
        throw new ValidationError("El tipo de colectivo debe ser una instancia de TipoDeColectivo");
      }
      this.tipo = tipo;
    }

    if (pais !== undefined) {
      if (pais !== null && !(pais instanceof Pais)) {
        throw new ValidationError("El país debe ser una instancia de Pais");
      }
      this.pais = pais;
    }

    if (provincia !== undefined) {
      if (provincia !== null && !(provincia instanceof Provincia)) {
        throw new ValidationError("La provincia debe ser una instancia de Provincia");
      }
      this.provincia = provincia;
    }

    if (ciudad !== undefined) {
      if (ciudad !== null && (typeof ciudad !== "string" || !ciudad.trim())) {
        throw new ValidationError("La ciudad debe ser un texto válido");
      }
      this.ciudad = ciudad ? ciudad.trim() : null;
    }
  }

  agregarProyecto(proyecto) {
    if (!proyecto) {
      throw new ValidationError("El proyecto a agregar no puede ser nulo o indefinido");
    }
    this.proyectos.push(proyecto);
  }

  // El array puede tener ids o proyectos poblados (desde Mongo): se compara siempre por id
  quitarProyecto(proyectoId) {
    const idDe = (proyecto) => String(proyecto?._id ?? proyecto?.id ?? proyecto);
    this.proyectos = this.proyectos.filter((proyecto) => idDe(proyecto) !== String(proyectoId));
  }

  enviarNotificacion(notificacion) {
    if (!notificacion) {
      throw new ValidationError("La notificación no puede ser nula");
    }

    const destinatario = notificacion.personaColaboradora;
    if (destinatario && destinatario.aceptaMensajeriaInterna === false) {
      throw new ValidationError("La persona colaboradora no acepta mensajería interna");
    }

    this.notificacionesEnviadas.push(notificacion);

    if (destinatario && typeof destinatario.recibirNotificacion === "function") {
      destinatario.recibirNotificacion(notificacion);
    }

    return notificacion;
  }

  contactarColaborador({
    personaColaboradora,
    perfil,
    proyecto = null,
    contenido,
    replicarPorMediosExternos = false,
  }) {
    if (!personaColaboradora) {
      throw new ValidationError("La persona colaboradora destinataria es obligatoria");
    }

    if (personaColaboradora.aceptaMensajeriaInterna === false) {
      throw new ValidationError("La persona colaboradora no acepta mensajería interna");
    }

    if (!perfil) {
      throw new ValidationError("El perfil de interés es obligatorio");
    }

    const mediosExternosUtilizados =
      replicarPorMediosExternos && Array.isArray(personaColaboradora.mediosDeContacto)
        ? [...personaColaboradora.mediosDeContacto]
        : [];

    const notificacion = new Notificacion({
      fecha: new Date(),
      contenido,
      colectivo: this,
      personaColaboradora,
      perfil,
      proyecto,
      mediosExternosUtilizados,
    });

    return this.enviarNotificacion(notificacion);
  }
}

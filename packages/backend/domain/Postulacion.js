import { UnprocessableEntityError } from "../errors/UnprocessableEntityError.js";
import { ConflictError } from "../errors/ConflictError.js";

export const EstadoPostulacion = Object.freeze({
  PENDIENTE: "Pendiente",
  ACEPTADA: "Aceptada",
  RECHAZADA: "Rechazada",
  BAJA: "Baja",
});

export const OrigenBaja = Object.freeze({
  COLECTIVO: "Colectivo",
  PERSONA_COLABORADORA: "Persona colaboradora",
});

const idDe = (referencia) => String(referencia?._id ?? referencia?.id ?? referencia);

export class Postulacion {
  constructor({ perfil, personaColaboradora, esAnonima = false }) {
    if (!perfil) {
      throw new UnprocessableEntityError("La postulación debe tener un perfil");
    }
    if (!personaColaboradora) {
      throw new UnprocessableEntityError("La postulación debe tener una persona colaboradora");
    }
    if (typeof esAnonima !== "boolean") {
      throw new UnprocessableEntityError("esAnonima debe ser un booleano true o false");
    }

    this.perfil = perfil;
    this.personaColaboradora = personaColaboradora;
    this.proyecto = perfil.proyecto;
    this.esAnonima = esAnonima;

    this.estado = EstadoPostulacion.PENDIENTE;
    this.fechaPostulacion = new Date();
    this.fechaRevision = null;
    this.fechaBaja = null;
    this.origenBaja = null;
  }

  aceptar(ahora = new Date()) {
    this._validarQueEstaPendiente("aceptar");
    this.estado = EstadoPostulacion.ACEPTADA;
    this.fechaRevision = ahora;
  }

  rechazar(ahora = new Date()) {
    this._validarQueEstaPendiente("rechazar");
    this.estado = EstadoPostulacion.RECHAZADA;
    this.fechaRevision = ahora;
  }


  darDeBaja(origen, ahora = new Date()) {
    if (!Object.values(OrigenBaja).includes(origen)) {
      throw new UnprocessableEntityError(
        "El origen de la baja debe ser alguno de los siguientes: " + Object.values(OrigenBaja).join(", "),
      );
    }
    if (!this.esActiva()) {
      throw new ConflictError(`No se puede dar de baja una postulación en estado ${this.estado}`);
    }
    if (this.estaPendiente() && origen === OrigenBaja.COLECTIVO) {
      throw new ConflictError("El colectivo no puede dar de baja una postulación pendiente: tiene que rechazarla");
    }

    this.estado = EstadoPostulacion.BAJA;
    this.fechaBaja = ahora;
    this.origenBaja = origen;
  }

  estaPendiente() {
    return this.estado === EstadoPostulacion.PENDIENTE;
  }

  estaAceptada() {
    return this.estado === EstadoPostulacion.ACEPTADA;
  }

  estaDeBaja() {
    return this.estado === EstadoPostulacion.BAJA;
  }

  // Activa: sigue en juego (a la espera de revisión, o ya colaborando)
  esActiva() {
    return this.estaPendiente() || this.estaAceptada();
  }

  
  static validarQuePuedePostularse(historialEnElProyecto, perfilId) {
    if (historialEnElProyecto.some((postulacion) => postulacion.estaDeBaja())) {
      throw new ConflictError("No podés volver a postularte a este proyecto: una baja es permanente");
    }
    if (historialEnElProyecto.some((postulacion) => postulacion.esActiva() && idDe(postulacion.perfil) === idDe(perfilId))) {
      throw new ConflictError("Ya tenés una postulación pendiente o aceptada para este perfil");
    }
  }

  _validarQueEstaPendiente(accion) {
    if (!this.estaPendiente()) {
      throw new ConflictError(`No se puede ${accion} una postulación en estado ${this.estado}: solo las pendientes`);
    }
  }
}

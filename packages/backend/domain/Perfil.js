import { Habilidad } from "./Habilidad.js";
import { UnprocessableEntityError } from "../errors/UnprocessableEntityError.js";
import { ConflictError } from "../errors/ConflictError.js";

export const UnidadCompromiso = Object.freeze({
  HORAS_TOTALES: "Horas totales",
  HORAS_SEMANALES: "Horas semanales",
  HORAS_MENSUALES: "Horas mensuales",
});

export const ModalidadColaboracion = Object.freeze({
  GRATUITA: "Gratuita",
  CON_INCENTIVO_ECONOMICO: "Con incentivo económico",
  CON_POSIBILIDAD_CONTRATACION: "Con posibilidad de contratación",
});

// Qué tanto encaja una persona con un perfil, según las habilidades requeridas que tiene
export const Coincidencia = Object.freeze({
  TOTAL: "TOTAL",
  PARCIAL: "PARCIAL",
});

const esHabilidad =(h) => h instanceof Habilidad || typeof h?.codigo === "string";

// undefined significa "no viene en el cambio"; null sí se toma como valor (y falla la validación)
const valorOActual = (nuevo, actual) => (nuevo === undefined ? actual : nuevo);

export class Perfil {
  constructor({
    nombre,
    descripcion,
    unidadCompromiso,
    cantidadHoras,
    modalidadesColaboracion,
    habilidadesRequeridas,
    habilidadesOpcionales,
    limiteColaboraciones = null,
    proyecto,
  }) {
    this._validarDatos({ nombre, descripcion, unidadCompromiso, cantidadHoras, modalidadesColaboracion, limiteColaboraciones });
    this._validarHabilidades(habilidadesRequeridas, habilidadesOpcionales);

    if (!proyecto) {
      throw new UnprocessableEntityError("El perfil debe tener un proyecto asignado");
    }

    this.nombre = nombre;
    this.descripcion = descripcion;
    this.unidadCompromiso = unidadCompromiso;
    this.cantidadHoras = cantidadHoras;
    this.modalidadesColaboracion = modalidadesColaboracion;
    this.habilidadesRequeridas = habilidadesRequeridas;
    this.habilidadesOpcionales = habilidadesOpcionales;
    this.limiteColaboraciones = limiteColaboraciones;
    this.proyecto = proyecto;
    // Postulacion[] del diagrama. Las maneja el equipo de Postulación: acá solo está la relación
    this.postulaciones = [];
  }

  _validarDatos({ nombre, descripcion, unidadCompromiso, cantidadHoras, modalidadesColaboracion, limiteColaboraciones = null }) {
    if (typeof nombre !== "string" || !nombre.trim()) {
      throw new UnprocessableEntityError("El perfil debe tener un nombre");
    }

    if (typeof descripcion !== "string" || !descripcion.trim()) {
      throw new UnprocessableEntityError("El perfil debe tener una descripcion");
    }

    if (!unidadCompromiso || !Object.values(UnidadCompromiso).includes(unidadCompromiso)) {
      throw new UnprocessableEntityError(
        "La unidad de compromiso debe ser alguna de las siguientes: " +
          Object.values(UnidadCompromiso).join(", "),
      );
    }

    if (cantidadHoras <= 0 || !Number.isInteger(cantidadHoras)) {
      throw new UnprocessableEntityError("La cantidad de horas debe ser un número entero positivo");
    }

    // null significa "sin límite"
    if (limiteColaboraciones !== null && (!Number.isInteger(limiteColaboraciones) || limiteColaboraciones <= 0)) {
      throw new UnprocessableEntityError("El límite de colaboraciones debe ser un número entero positivo");
    }

    if (
      !Array.isArray(modalidadesColaboracion) ||
      modalidadesColaboracion.length === 0 ||
      modalidadesColaboracion.some((mc) => !Object.values(ModalidadColaboracion).includes(mc))
    ) {
      throw new UnprocessableEntityError(
        "El perfil debe tener al menos una modalidad de colaboración: " +
          Object.values(ModalidadColaboracion).join(", "),
      );
    }
  }

  _validarHabilidades(habilidadesRequeridas, habilidadesOpcionales) {
    if (
      !Array.isArray(habilidadesRequeridas) ||
      habilidadesRequeridas.length === 0 ||
      habilidadesRequeridas.some((h) => !esHabilidad(h))
    ) {
      throw new UnprocessableEntityError(
        "El perfil debe tener al menos una habilidad requerida, y todas deben ser instancias de Habilidad",
      );
    }

    if (
      !Array.isArray(habilidadesOpcionales) ||
      habilidadesOpcionales.some((h) => !esHabilidad(h))
    ) {
      throw new UnprocessableEntityError(
        "Las habilidades opcionales deben venir en un array de instancias de Habilidad",
      );
    }
  }

  // Solo se reemplazan los campos que vienen definidos. Se valida todo antes de asignar,
  // así un cambio inválido no deja el perfil a medio modificar.
  actualizarDatos(cambios) {
    const datos = {
      nombre: valorOActual(cambios.nombre, this.nombre),
      descripcion: valorOActual(cambios.descripcion, this.descripcion),
      unidadCompromiso: valorOActual(cambios.unidadCompromiso, this.unidadCompromiso),
      cantidadHoras: valorOActual(cambios.cantidadHoras, this.cantidadHoras),
      modalidadesColaboracion: valorOActual(cambios.modalidadesColaboracion, this.modalidadesColaboracion),
      limiteColaboraciones: valorOActual(cambios.limiteColaboraciones, this.limiteColaboraciones ?? null),
    };
    this._validarDatos(datos);

    this.nombre = datos.nombre;
    this.descripcion = datos.descripcion;
    this.unidadCompromiso = datos.unidadCompromiso;
    this.cantidadHoras = datos.cantidadHoras;
    this.modalidadesColaboracion = datos.modalidadesColaboracion;
    this.limiteColaboraciones = datos.limiteColaboraciones;
  }

  actualizarHabilidades({ habilidadesRequeridas, habilidadesOpcionales }) {
    this._validarHabilidades(habilidadesRequeridas, habilidadesOpcionales);
    this.habilidadesRequeridas = habilidadesRequeridas;
    this.habilidadesOpcionales = habilidadesOpcionales;
  }

  // No se puede dejar un límite menor a las colaboraciones que el perfil ya aceptó (igual sí: el cupo queda completo).
  // La cantidad de aceptadas la conoce quien maneja las postulaciones, por eso llega por parámetro.
  validarQueElLimiteNoQuedeBajoLasAceptadas(cantidadAceptadas) {
    if (this.tieneLimiteDeColaboraciones() && cantidadAceptadas > this.limiteColaboraciones) {
      throw new ConflictError(`No se puede bajar el límite a ${this.limiteColaboraciones}: el perfil ya tiene ${cantidadAceptadas} colaboraciones aceptadas`);
    }
  }

  tieneLimiteDeColaboraciones() {
    return this.limiteColaboraciones !== null && this.limiteColaboraciones !== undefined;
  }

  // La cantidad de colaboraciones ya aceptadas la conoce quien maneja las postulaciones
  limiteAlcanzado(cantidadAceptadas) {
    return this.tieneLimiteDeColaboraciones() && cantidadAceptadas >= this.limiteColaboraciones;
  }

  // Cuántos lugares quedan: null si el perfil no tiene límite (nunca se completa)
  cuposDisponibles(cantidadAceptadas) {
    if (!this.tieneLimiteDeColaboraciones()) return null;
    return Math.max(0, this.limiteColaboraciones - cantidadAceptadas);
  }

  // Alcanza con tener al menos una de las requeridas para poder postularse
  esCompatibleCon(personaColaboradora) {
    return this.habilidadesRequeridas.some((h) => personaColaboradora.tieneHabilidad(h));
  }

  habilidadesFaltantesDe(personaColaboradora) {
    return this.habilidadesRequeridas.filter((h) => !personaColaboradora.tieneHabilidad(h));
  }

  // TOTAL: tiene todas las requeridas. PARCIAL: tiene alguna. null: ninguna (no es compatible)
  coincidenciaCon(personaColaboradora) {
    if (!this.esCompatibleCon(personaColaboradora)) return null;
    return this.habilidadesFaltantesDe(personaColaboradora).length === 0 ? Coincidencia.TOTAL : Coincidencia.PARCIAL;
  }

  afinidadCon(personaColaboradora) {
    return (this.habilidadesOpcionales ?? []).filter((h) => personaColaboradora.tieneHabilidad(h)).length;
  }
}
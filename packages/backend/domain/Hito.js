import { UnprocessableEntityError } from "../errors/UnprocessableEntityError.js";

export class Hito {
  constructor({ descripcion, porcentajeConcrecion, fecha = new Date(), proyecto }) {
    if (!proyecto) {
      throw new UnprocessableEntityError("El hito debe tener un proyecto asignado");
    }

    this._validarDatos({ descripcion, porcentajeConcrecion });

    this.descripcion = descripcion;
    this.porcentajeConcrecion = porcentajeConcrecion;
    this.fecha = this._validarFecha(fecha);
    this.proyecto = proyecto;
    this.eliminado = false;
  }

  _validarDatos({ descripcion, porcentajeConcrecion }) {
    if (typeof descripcion !== "string" || !descripcion.trim()) {
      throw new UnprocessableEntityError("El hito debe tener una descripcion");
    }

    if (!Number.isInteger(porcentajeConcrecion) || porcentajeConcrecion < 0 || porcentajeConcrecion > 100) {
      throw new UnprocessableEntityError("El porcentaje de concreción debe ser un número entero entre 0 y 100");
    }
  }

  // Acepta un Date o un texto con fecha (como llega en el JSON) y devuelve siempre un Date
  _validarFecha(fecha) {
    const fechaComoDate = fecha instanceof Date ? fecha : new Date(fecha);
    if ((!(fecha instanceof Date) && typeof fecha !== "string") || Number.isNaN(fechaComoDate.getTime())) {
      throw new UnprocessableEntityError("La fecha del hito no es válida");
    }
    return fechaComoDate;
  }

  actualizar({ descripcion, porcentajeConcrecion, fecha = this.fecha }) {
    this._validarDatos({ descripcion, porcentajeConcrecion });
    const fechaValidada = this._validarFecha(fecha);
    this.descripcion = descripcion;
    this.porcentajeConcrecion = porcentajeConcrecion;
    this.fecha = fechaValidada;
  }
}
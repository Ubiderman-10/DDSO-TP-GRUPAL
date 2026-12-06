import { ValidationError } from "../errors/ValidationError.js";

export class Pais {
  constructor({ nombre } = {}) {
    if (typeof nombre !== "string" || !nombre.trim()) {
      throw new ValidationError("El nombre del país debe ser un texto no vacío");
    }

    this.nombre = nombre.trim();
  }
}

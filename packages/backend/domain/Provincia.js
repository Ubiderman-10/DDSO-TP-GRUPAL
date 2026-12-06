import { ValidationError } from "../errors/ValidationError.js";

export class Provincia {
  constructor({ nombre } = {}) {
    if (typeof nombre !== "string" || !nombre.trim()) {
      throw new ValidationError("El nombre de la provincia debe ser un texto no vacío");
    }

    this.nombre = nombre.trim();
  }
}

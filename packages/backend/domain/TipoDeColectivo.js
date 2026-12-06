import { ValidationError } from "../errors/ValidationError.js";

export class TipoDeColectivo {
  static VALORES_PERMITIDOS = [
    "Fundación",
    "Asociación barrial",
    "ONG",
    "Asamblea",
  ];

  constructor({ nombre } = {}) {
    if (typeof nombre !== "string" || !nombre.trim()) {
      throw new ValidationError("El tipo de colectivo debe ser un texto no vacío");
    }

    const nombreLimpio = nombre.trim();
    const valorNormalizado = TipoDeColectivo.VALORES_PERMITIDOS.find(
      (opcion) =>
        opcion.localeCompare(nombreLimpio, undefined, {
          sensitivity: "base",
        }) === 0,
    );

    if (!valorNormalizado) {
      throw new ValidationError(
        `Tipo de colectivo inválido: '${nombreLimpio}'. Valores permitidos: ${TipoDeColectivo.VALORES_PERMITIDOS.join(", ")}`,
      );
    }

    this.nombre = valorNormalizado;
  }
}

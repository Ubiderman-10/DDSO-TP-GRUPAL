import { ValidationError } from "../errors/ValidationError.js";

export const TipoMedioContacto = Object.freeze({
  EMAIL: "Email",
  WHATSAPP: "WhatsApp",
  SMS: "SMS",
});

const REGEX_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Números de teléfono en formato internacional: +54 9 11 1234-5678, 011 4444 5555, etc.
const REGEX_TELEFONO = /^\+?\d{8,15}$/;

export class MedioDeContacto {
  constructor({ tipo, valor }) {
    if (!tipo || !Object.values(TipoMedioContacto).includes(tipo)) {
      throw new ValidationError(
        "El tipo de medio de contacto debe ser alguno de los siguientes: " +
          Object.values(TipoMedioContacto).join(", "),
      );
    }

    if (typeof valor !== "string" || valor.trim() === "") {
      throw new ValidationError("El medio de contacto debe tener un valor");
    }

    const valorNormalizado = valor.trim();

    if (tipo === TipoMedioContacto.EMAIL) {
      if (!REGEX_EMAIL.test(valorNormalizado)) {
        throw new ValidationError("El email no tiene un formato válido");
      }
    } else if (!REGEX_TELEFONO.test(valorNormalizado.replace(/[\s-]/g, ""))) {
      throw new ValidationError(`El número de ${tipo} no tiene un formato válido`);
    }

    this.tipo = tipo;
    this.valor = valorNormalizado;
  }

  esIgualA(otro) {
    return this.tipo === otro.tipo && this.valor.toLowerCase() === otro.valor.toLowerCase();
  }
}

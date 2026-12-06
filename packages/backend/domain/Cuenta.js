import { ValidationError } from "../errors/ValidationError.js";

export const TipoCuenta = Object.freeze({
  GITHUB: "GitHub",
  GITLAB: "GitLab",
});

export class Cuenta {
  constructor({ nombreUsuario, tipo }) {
    if (!nombreUsuario) {
      throw new ValidationError("La cuenta debe tener un nombre de usuario");
    }

    if (!tipo || !Object.values(TipoCuenta).includes(tipo)) {
      throw new ValidationError(
        "El tipo de cuenta debe ser alguno de los siguientes: " +
          Object.values(TipoCuenta).join(", "),
      );
    }

    this.nombreUsuario = nombreUsuario;
    this.tipo = tipo;
  }
}

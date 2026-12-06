import { ValidationError } from "../errors/ValidationError.js";

// Usuario no forma parte del diagrama de dominio: es la cuenta con la que alguien inicia sesión.
// Cada usuario representa a un colectivo o a una persona colaboradora, según su rol.
export const RolUsuario = Object.freeze({
  COLECTIVO: "Colectivo",
  PERSONA_COLABORADORA: "Persona colaboradora",
});

const REGEX_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const LARGO_MINIMO_PASSWORD = 8;

// Una referencia puede venir como entidad, como documento poblado o como id suelto
const idDe = (referencia) => {
  if (referencia === null || referencia === undefined) {
    return null;
  }
  if (typeof referencia === "object") {
    const id = referencia._id ?? referencia.id;
    return id === null || id === undefined ? null : String(id);
  }
  return String(referencia);
};

export class Usuario {
  constructor({ email, passwordHash, rol, colectivo = null, personaColaboradora = null }) {
    this.email = Usuario.normalizarEmail(email);

    if (typeof passwordHash !== "string" || !passwordHash) {
      throw new ValidationError("El usuario debe tener una contraseña");
    }

    if (!Object.values(RolUsuario).includes(rol)) {
      throw new ValidationError(
        "El rol del usuario debe ser alguno de los siguientes: " + Object.values(RolUsuario).join(", "),
      );
    }

    // El usuario representa exactamente a la entidad que corresponde a su rol
    if (rol === RolUsuario.COLECTIVO && (!colectivo || personaColaboradora)) {
      throw new ValidationError("Un usuario de colectivo debe estar asociado a un colectivo y solo a él");
    }
    if (rol === RolUsuario.PERSONA_COLABORADORA && (!personaColaboradora || colectivo)) {
      throw new ValidationError(
        "Un usuario de persona colaboradora debe estar asociado a una persona colaboradora y solo a ella",
      );
    }

    this.passwordHash = passwordHash;
    this.rol = rol;
    this.colectivo = colectivo;
    this.personaColaboradora = personaColaboradora;
  }

  // El email identifica al usuario: se compara sin espacios y sin distinguir mayúsculas
  static normalizarEmail(email) {
    if (typeof email !== "string" || !REGEX_EMAIL.test(email.trim())) {
      throw new ValidationError("El email no tiene un formato válido");
    }
    return email.trim().toLowerCase();
  }

  static validarPassword(password) {
    if (typeof password !== "string" || password.length < LARGO_MINIMO_PASSWORD) {
      throw new ValidationError(`La contraseña debe tener al menos ${LARGO_MINIMO_PASSWORD} caracteres`);
    }
  }

  esColectivo() {
    return this.rol === RolUsuario.COLECTIVO;
  }

  esPersonaColaboradora() {
    return this.rol === RolUsuario.PERSONA_COLABORADORA;
  }

  // Lo que viaja en el token y queda en req.usuario: con esto cada request sabe quién opera
  datosDeSesion() {
    return {
      id: idDe(this),
      rol: this.rol,
      colectivoId: idDe(this.colectivo),
      personaColaboradoraId: idDe(this.personaColaboradora),
    };
  }
}

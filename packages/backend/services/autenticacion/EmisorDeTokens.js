import jwt from "jsonwebtoken";
import { UnauthorizedError } from "../../errors/UnauthorizedError.js";

// Adaptador sobre jsonwebtoken: firma y verifica los tokens de sesión
export class EmisorDeTokens {
  constructor({ secreto, expiraEn = "8h" } = {}) {
    if (!secreto) {
      throw new Error("Falta el secreto para firmar los tokens (JWT_SECRET)");
    }
    this.secreto = secreto;
    this.expiraEn = expiraEn;
  }

  emitir(datos) {
    return jwt.sign(datos, this.secreto, { expiresIn: this.expiraEn });
  }

  verificar(token) {
    try {
      return jwt.verify(token, this.secreto);
    } catch (error) {
      const mensaje =
        error.name === "TokenExpiredError"
          ? "La sesión expiró: volvé a iniciar sesión"
          : "El token de sesión no es válido";
      throw new UnauthorizedError(mensaje);
    }
  }
}

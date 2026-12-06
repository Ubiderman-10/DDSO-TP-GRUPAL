import { UnauthorizedError } from "../errors/UnauthorizedError.js";
import { ForbiddenError } from "../errors/ForbiddenError.js";

// Se monta para toda la app: si el pedido trae "Authorization: Bearer <token>" válido, deja en
// req.usuario quién opera ({ id, rol, colectivoId, personaColaboradoraId }). Sin encabezado, el
// pedido sigue como anónimo y cada ruta privada decide si lo rechaza. Un token inválido o vencido
// se rechaza siempre (401), para que el cliente sepa que tiene que volver a iniciar sesión.
export function cargarUsuario(autenticacionService) {
  return (req, res, next) => {
    const encabezado = req.headers.authorization;
    if (!encabezado) {
      return next();
    }

    const [esquema, token] = encabezado.split(" ");
    if (esquema !== "Bearer" || !token) {
      return next(new UnauthorizedError("El encabezado Authorization debe tener la forma 'Bearer <token>'"));
    }

    try {
      req.usuario = autenticacionService.verificarToken(token);
      return next();
    } catch (error) {
      return next(error);
    }
  };
}

export function requerirSesion(req, res, next) {
  if (!req.usuario) {
    return next(new UnauthorizedError());
  }
  return next();
}

export function requerirRol(rol) {
  return (req, res, next) => {
    if (!req.usuario) {
      return next(new UnauthorizedError());
    }
    if (req.usuario.rol !== rol) {
      return next(new ForbiddenError(`Esta acción es solo para usuarios con rol ${rol}`));
    }
    return next();
  };
}

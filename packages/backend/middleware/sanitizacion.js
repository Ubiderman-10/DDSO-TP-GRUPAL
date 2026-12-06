import { sanitizarObjeto } from "../utils/sanitizador.js";

/**
 * Middleware global de Express para sanitizar automáticamente todos los campos textuales
 * de las peticiones entrantes (req.body, req.query, req.params).
 *
 * Previene que ingresen etiquetas HTML peligrosas como <script>, <iframe>, <object>, etc.
 */
export function sanitizarEntradas(req, res, next) {
  try {
    if (req.body && typeof req.body === "object") {
      req.body = sanitizarObjeto(req.body);
    }
    if (req.query && typeof req.query === "object") {
      for (const [clave, valor] of Object.entries(req.query)) {
        req.query[clave] = sanitizarObjeto(valor);
      }
    }
    if (req.params && typeof req.params === "object") {
      for (const [clave, valor] of Object.entries(req.params)) {
        req.params[clave] = sanitizarObjeto(valor);
      }
    }
    next();
  } catch (error) {
    next(error);
  }
}

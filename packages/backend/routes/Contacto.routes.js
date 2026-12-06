import { Router } from "express";
import { requerirRol } from "../middleware/autenticacion.js";
import { RolUsuario } from "../domain/Usuario.js";

// Se monta en /personas-colaboradoras/:id/contacto. Solo un colectivo con sesión puede pedir los datos de contacto:
// sin sesión responde 401 y con la sesión de una persona colaboradora, 403.
export function crearContactoRouter(contactoController) {
    const router = Router({ mergeParams: true });
    router.get("/", requerirRol(RolUsuario.COLECTIVO), (req, res, next) => contactoController.obtenerDatosDeContacto(req, res, next));

    return router;
}

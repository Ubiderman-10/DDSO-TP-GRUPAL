import { Router } from "express";
import { requerirRol } from "../middleware/autenticacion.js";
import { RolUsuario } from "../domain/Usuario.js";

const soloPersona = requerirRol(RolUsuario.PERSONA_COLABORADORA);
const soloColectivo = requerirRol(RolUsuario.COLECTIVO);

// Se monta en /proyectos/:proyectoId/perfiles/:perfilId/postulaciones: una persona se postula a un perfil, o el colectivo lista las recibidas
export function crearPostulacionesDePerfilRouter(postulacionController) {
    const router = Router({ mergeParams: true });
    router.post("/", soloPersona, (req, res, next) => postulacionController.postular(req, res, next));
    router.get("/", soloColectivo, (req, res, next) => postulacionController.listarPostulacionesDePerfil(req, res, next));

    return router;
}

// Se monta en /postulaciones: lo que se hace sobre una postulación ya existente
export function crearPostulacionRouter(postulacionController) {
    const router = Router();
    router.get("/mias", soloPersona, (req, res, next) => postulacionController.listarMisPostulaciones(req, res, next));
    router.patch("/:postulacionId/baja", soloPersona, (req, res, next) => postulacionController.darmeDeBaja(req, res, next));
    router.patch("/:postulacionId/aceptar", soloColectivo, (req, res, next) => postulacionController.aceptar(req, res, next));
    router.patch("/:postulacionId/rechazar", soloColectivo, (req, res, next) => postulacionController.rechazar(req, res, next));
    router.patch("/:postulacionId/desasociar", soloColectivo, (req, res, next) => postulacionController.desasociarPersona(req, res, next));

    return router;
}

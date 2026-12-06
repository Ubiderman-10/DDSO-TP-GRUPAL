import { Router } from "express";
import { requerirRol } from "../middleware/autenticacion.js";
import { RolUsuario } from "../domain/Usuario.js";

export function crearProyectoRoutes(proyectoController) {
    const router = Router();
    router.get("/", (req, res, next) => proyectoController.listarProyectos(req, res, next));
    // La persona sale de la sesión. Va antes de "/:proyectoId" para que "compatibles" no se tome como un id
    router.get("/compatibles", requerirRol(RolUsuario.PERSONA_COLABORADORA), (req, res, next) => proyectoController.buscarProyectosCompatibles(req, res, next));
    router.get("/:proyectoId",(req, res, next) => proyectoController.obtenerProyecto(req, res, next));
    router.post("/", (req, res, next) => proyectoController.crearProyecto(req, res, next));
    router.patch("/:proyectoId/cerrarProyecto", (req, res, next) => proyectoController.cerrarProyecto(req, res, next));
    router.patch("/:proyectoId", (req, res, next) => proyectoController.actualizarProyecto(req, res, next));
    router.delete("/:proyectoId", (req, res, next) => proyectoController.eliminarProyecto(req, res, next));

    return router;
}

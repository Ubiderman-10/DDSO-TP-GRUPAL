import { Router } from "express";
import { requerirRol } from "../middleware/autenticacion.js";
import { RolUsuario } from "../domain/Usuario.js";

const soloColectivo = requerirRol(RolUsuario.COLECTIVO);

export function crearColectivoRouter(colectivoController) {
  const router = Router();
  router.post("/", (req, res, next) => colectivoController.crear(req, res, next));
  router.get("/mi-colectivo", soloColectivo, (req, res, next) => colectivoController.obtenerMiColectivo(req, res, next));
  router.patch("/mi-colectivo", soloColectivo, (req, res, next) => colectivoController.actualizarMiColectivo(req, res, next));
  router.get("/", (req, res, next) => colectivoController.listar(req, res, next));
  // Contacto interno y mensajes enviados: el colectivo sale de la sesión. Van antes de "/:id" para que "me" no se tome como un id
  router.post("/me/notificaciones", soloColectivo, (req, res, next) => colectivoController.contactar(req, res, next));
  router.get("/me/notificaciones", soloColectivo, (req, res, next) => colectivoController.listarMisNotificaciones(req, res, next));
  router.get("/:id", (req, res, next) => colectivoController.obtenerPorId(req, res, next));
  // Solo el colectivo dueño del proyecto (sale de la sesión)
  router.get(
    "/proyectos/:proyectoId/perfiles/:perfilId/colaboradores",
    soloColectivo,
    (req, res, next) => colectivoController.buscarColaboradoresParaPerfil(req, res, next),
  );
  //router.post("/:id/proyectos", (req, res, next) =>
  //  colectivoController.agregarProyecto(req, res, next),
  //);
  return router;
}

export default crearColectivoRouter;

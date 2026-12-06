import { Router } from "express";

// Se monta en /colectivos/:colectivoId/linea-de-tiempo (mergeParams para leer :colectivoId)
export function crearTimelineRoutes(timelineController) {
  const router = Router({ mergeParams: true });
  router.get("/", (req, res, next) => timelineController.obtenerLineaDeTiempo(req, res, next));
  return router;
}

export default crearTimelineRoutes;

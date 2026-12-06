import { Router } from "express";

export function crearRssRouter(rssController) {
  const router = Router();

  // Ruta principal del feed RSS 2.0 y su alias feed.xml
  router.get("/", (req, res, next) => rssController.obtenerFeed(req, res, next));
  router.get("/feed.xml", (req, res, next) => rssController.obtenerFeed(req, res, next));

  return router;
}

export default crearRssRouter;

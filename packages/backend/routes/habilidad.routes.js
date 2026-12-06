import { Router } from "express";

export function crearHabilidadRouter(habilidadController) {
    const router = Router();
    router.get("/", (req, res, next) => habilidadController.listarHabilidades(req, res, next));
    router.post("/", (req, res, next) => habilidadController.crearHabilidad(req, res, next));

    return router;
}
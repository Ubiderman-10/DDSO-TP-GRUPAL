import { Router } from "express";
import { requerirSesion } from "../middleware/autenticacion.js";

export function crearAutenticacionRouter(autenticacionController) {
    const router = Router();
    router.post("/registro/persona-colaboradora", (req, res, next) => autenticacionController.registrarPersonaColaboradora(req, res, next));
    router.post("/registro/colectivo", (req, res, next) => autenticacionController.registrarColectivo(req, res, next));
    router.post("/login", (req, res, next) => autenticacionController.iniciarSesion(req, res, next));
    router.get("/me", requerirSesion, (req, res, next) => autenticacionController.obtenerSesion(req, res, next));

    return router;
}

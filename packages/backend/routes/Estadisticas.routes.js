import { Router } from "express";

// Se monta en /estadisticas. Es pública (requerimiento adicional 30): no pide sesión ni rol
export function crearEstadisticasRouter(estadisticasController) {
    const router = Router();
    router.get("/", (req, res, next) => estadisticasController.obtenerEstadisticas(req, res, next));

    return router;
}

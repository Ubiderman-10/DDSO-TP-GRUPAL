import { Router } from "express";

export function crearPerfilRoutes(perfilController){
    const router = Router({mergeParams:true});
    router.get("/", (req, res, next) => perfilController.listarPerfiles(req, res, next));
    router.get("/:perfilId", (req, res, next) => perfilController.obtenerPerfil(req, res, next));
    router.post("/", (req, res, next) => perfilController.crearPerfil(req, res, next));
    router.patch("/:perfilId", (req, res, next) => perfilController.actualizarPerfil(req, res, next));
    router.delete("/:perfilId", (req, res, next) => perfilController.eliminarPerfil(req, res, next));

    return router;
}
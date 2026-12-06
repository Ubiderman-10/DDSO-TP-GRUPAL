import { Router } from "express";

export function crearHitoRoutes(hitoController){
    const router = Router({mergeParams:true});
    router.get("/", (req, res, next) => hitoController.listarHitos(req, res, next));
    router.get("/:hitoId", (req, res, next) => hitoController.obtenerHito(req, res, next));
    router.post("/", (req, res, next) => hitoController.agregarHito(req, res, next));
    router.patch("/:hitoId", (req, res, next) => hitoController.actualizarHito(req,res,next));
    router.delete("/:hitoId", (req,res,next) => hitoController.eliminarHito(req,res,next));


    return router;
}
import { Router } from "express";
import { requerirRol } from "../middleware/autenticacion.js";
import { RolUsuario } from "../domain/Usuario.js";

export function crearPersonaColaboradoraRouter(personaColaboradoraController) {
    const router = Router();

    // Mi perfil: solo para personas colaboradoras con sesión iniciada. Va antes de "/:id" para que "me" no se tome como un id.
    const soloPersona = requerirRol(RolUsuario.PERSONA_COLABORADORA);
    router.get("/me", soloPersona, (req, res, next) => personaColaboradoraController.obtenerMiPerfil(req, res, next));
    router.patch("/me", soloPersona, (req, res, next) => personaColaboradoraController.actualizarMiPerfil(req, res, next));
    router.put("/me/medios-de-contacto", soloPersona, (req, res, next) => personaColaboradoraController.reemplazarMisMediosDeContacto(req, res, next));
    router.put("/me/cuentas", soloPersona, (req, res, next) => personaColaboradoraController.reemplazarMisCuentas(req, res, next));
    router.post("/me/habilidades", soloPersona, (req, res, next) => personaColaboradoraController.agregarMiHabilidad(req, res, next));
    router.delete("/me/habilidades/:codigo", soloPersona, (req, res, next) => personaColaboradoraController.quitarMiHabilidad(req, res, next));
    router.get("/me/notificaciones", soloPersona, (req, res, next) => personaColaboradoraController.obtenerMisNotificaciones(req, res, next));

    router.get("/", (req, res, next) => personaColaboradoraController.listarPersonasColaboradoras(req, res, next));
    router.get("/:id", (req, res, next) => personaColaboradoraController.obtenerPersonaColaboradoraPorId(req, res, next));
    router.post("/", (req, res, next) => personaColaboradoraController.crearPersonaColaboradora(req, res, next));
    router.post("/:id/medios-de-contacto", (req, res, next) => personaColaboradoraController.agregarMedioDeContacto(req, res, next));
    router.post("/:id/agregarHabilidad", (req, res, next) => personaColaboradoraController.agregarHabilidadAPersona(req, res, next));

    return router;
}
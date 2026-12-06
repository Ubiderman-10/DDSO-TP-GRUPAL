import { validarCamposPermitidos, colectivoAutenticado } from "./validaciones.js";

// La persona y el colectivo salen siempre de la sesión (req.usuario), nunca del body ni de la URL
export class PostulacionController {
    constructor(postulacionService) {
        this.postulacionService = postulacionService;
    }

    async postular(req, res, next) {
        try {
            validarCamposPermitidos(req.body ?? {}, ["esAnonima"]);
            const { proyectoId, perfilId } = req.params;
            const postulacion = await this.postulacionService.postular(
                { proyectoId, perfilId, personaColaboradoraId: req.usuario.personaColaboradoraId },
                { esAnonima: req.body?.esAnonima ?? false },
            );
            return res.status(201).json(postulacion);
        } catch (error) {
            return next(error);
        }
    }

    async listarMisPostulaciones(req, res, next) {
        try {
            const postulaciones = await this.postulacionService.listarPostulacionesDePersona(req.usuario.personaColaboradoraId);
            return res.status(200).json(postulaciones);
        } catch (error) {
            return next(error);
        }
    }

    // Desanotación desde el lado de la persona: es permanente, no puede volver a postularse al proyecto
    async darmeDeBaja(req, res, next) {
        try {
            const postulacion = await this.postulacionService.retirarPostulacion({
                postulacionId: req.params.postulacionId,
                personaColaboradoraId: req.usuario.personaColaboradoraId,
            });
            return res.status(200).json(postulacion);
        } catch (error) {
            return next(error);
        }
    }

    // Desanotación desde el lado del colectivo dueño del proyecto: también es permanente
    async desasociarPersona(req, res, next) {
        try {
            const postulacion = await this.postulacionService.desasociarPersona({
                postulacionId: req.params.postulacionId,
                colectivoId: colectivoAutenticado(req),
            });
            return res.status(200).json(postulacion);
        } catch (error) {
            return next(error);
        }
    }

    // Aceptación por parte del colectivo dueño del proyecto
    async aceptar(req, res, next) {
        try {
            const postulacion = await this.postulacionService.aceptar({
                postulacionId: req.params.postulacionId,
                colectivoId: colectivoAutenticado(req),
            });
            return res.status(200).json(postulacion);
        } catch (error) {
            return next(error);
        }
    }

    // Rechazo por parte del colectivo dueño del proyecto
    async rechazar(req, res, next) {
        try {
            const postulacion = await this.postulacionService.rechazar({
                postulacionId: req.params.postulacionId,
                colectivoId: colectivoAutenticado(req),
            });
            return res.status(200).json(postulacion);
        } catch (error) {
            return next(error);
        }
    }

    // Listado de postulaciones recibidas para un perfil específico del colectivo
    async listarPostulacionesDePerfil(req, res, next) {
        try {
            const { proyectoId, perfilId } = req.params;
            const postulaciones = await this.postulacionService.listarPostulacionesDePerfil({
                proyectoId,
                perfilId,
                colectivoId: colectivoAutenticado(req),
            });
            return res.status(200).json(postulaciones);
        } catch (error) {
            return next(error);
        }
    }
}

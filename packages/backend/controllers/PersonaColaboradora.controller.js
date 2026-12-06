import { ValidationError } from "../errors/ValidationError.js";
import { validarCamposPermitidos } from "./validaciones.js";

const CAMPOS_EDITABLES = ["nombreFantasia", "nombre", "apellido", "pronombres", "presentacion", "aceptaMensajeriaInterna"];

export class PersonaColaboradoraController {
    constructor(personaColaboradoraService, notificacionService) {
        this.personaColaboradoraService = personaColaboradoraService;
        this.notificacionService = notificacionService;
    }

    async crearPersonaColaboradora(req, res, next) {        
        try {
            const { nombreFantasia, nombre, apellido, pronombres, presentacion, cuentas, mediosDeContacto, aceptaMensajeriaInterna } = req.body;
            const tieneCuentas = Array.isArray(cuentas) && cuentas.length > 0;
            const persona = await this.personaColaboradoraService.crearPersonaColaboradora({
                nombreFantasia, nombre, apellido, pronombres, presentacion, cuentas, mediosDeContacto, aceptaMensajeriaInterna
            });
            return res.status(201).json(persona);
        } catch (error) {
            return next(error);
        }
    }

    async listarPersonasColaboradoras(req, res, next) {
        try { 
            const personas = await this.personaColaboradoraService.listarPersonasColaboradoras();
            return res.status(200).json(personas);
        } catch(error) {
            return next(error);
        }
    }

    async obtenerPersonaColaboradoraPorId(req, res, next) {
        try {
            const { id } = req.params;
            const persona = await this.personaColaboradoraService.buscarPersonaColaboradoraPorId(id);
            return res.status(200).json(persona);
        } catch (error) {
            return next(error);
        }
    }

    async agregarMedioDeContacto(req, res, next) {
        try {
            const { id } = req.params;
            const { tipo, valor } = req.body;

            if (!tipo || !valor) {
                throw new ValidationError("tipo y valor son requeridos");
            }

            const medio = await this.personaColaboradoraService.agregarMedioDeContactoAPersona({
                personaId: id, tipo, valor
            });
            return res.status(201).json(medio);
        } catch (error) {
            return next(error);
        }
    }

    async agregarHabilidadAPersona(req, res, next) {
        try {
            const { id } = req.params;
            const { habilidadCodigo } = req.body;

            if (!habilidadCodigo) {
                throw new ValidationError("habilidadCodigo es requerido");
            }

            const persona = await this.personaColaboradoraService.agregarHabilidadAPersona({
                personaId: id, habilidadCodigo
            });
            return res.status(201).json(persona);
        } catch (error) {
            return next(error);
        }
    }

    // --- Mi perfil: la persona sale siempre de la sesión, nunca de la URL ---

    async obtenerMiPerfil(req, res, next) {
        try {
            const perfil = await this.personaColaboradoraService.obtenerMiPerfil(req.usuario.personaColaboradoraId);
            return res.status(200).json(perfil);
        } catch (error) {
            return next(error);
        }
    }

    async actualizarMiPerfil(req, res, next) {
        try {
            validarCamposPermitidos(req.body, CAMPOS_EDITABLES);
            const perfil = await this.personaColaboradoraService.actualizarMiPerfil(req.usuario.personaColaboradoraId, req.body);
            return res.status(200).json(perfil);
        } catch (error) {
            return next(error);
        }
    }

    async reemplazarMisMediosDeContacto(req, res, next) {
        try {
            validarCamposPermitidos(req.body, ["mediosDeContacto"]);
            const perfil = await this.personaColaboradoraService.reemplazarMisMediosDeContacto(
                req.usuario.personaColaboradoraId, req.body.mediosDeContacto
            );
            return res.status(200).json(perfil);
        } catch (error) {
            return next(error);
        }
    }

    async reemplazarMisCuentas(req, res, next) {
        try {
            validarCamposPermitidos(req.body, ["cuentas"]);
            const perfil = await this.personaColaboradoraService.reemplazarMisCuentas(req.usuario.personaColaboradoraId, req.body.cuentas);
            return res.status(200).json(perfil);
        } catch (error) {
            return next(error);
        }
    }

    async agregarMiHabilidad(req, res, next) {
        try {
            validarCamposPermitidos(req.body, ["habilidadCodigo"]);
            const perfil = await this.personaColaboradoraService.agregarMiHabilidad(req.usuario.personaColaboradoraId, req.body.habilidadCodigo);
            return res.status(201).json(perfil);
        } catch (error) {
            return next(error);
        }
    }

    async quitarMiHabilidad(req, res, next) {
        try {
            const perfil = await this.personaColaboradoraService.quitarMiHabilidad(req.usuario.personaColaboradoraId, req.params.codigo);
            return res.status(200).json(perfil);
        } catch (error) {
            return next(error);
        }
    }

    // Mis mensajes: los que recibió la persona de la sesión, del más reciente al más antiguo
    async obtenerMisNotificaciones(req, res, next) {
        try {
            const notificaciones = await this.notificacionService.obtenerNotificacionesDePersona(req.usuario.personaColaboradoraId);
            return res.status(200).json(notificaciones);
        } catch (error) {
            return next(error);
        }
    }
}

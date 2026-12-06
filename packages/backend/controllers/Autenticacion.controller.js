import { validarCamposPermitidos } from "./validaciones.js";

const CREDENCIALES = ["email", "password"];
const CAMPOS_PERSONA = [
    "nombreFantasia", "nombre", "apellido", "pronombres", "presentacion",
    "cuentas", "mediosDeContacto", "aceptaMensajeriaInterna",
];
const CAMPOS_COLECTIVO = ["nombre", "descripcion", "tipo", "pais", "provincia", "ciudad"];

export class AutenticacionController {
    constructor(autenticacionService) {
        this.autenticacionService = autenticacionService;
    }

    async registrarPersonaColaboradora(req, res, next) {
        try {
            validarCamposPermitidos(req.body, [...CREDENCIALES, ...CAMPOS_PERSONA]);
            const sesion = await this.autenticacionService.registrarPersonaColaboradora(req.body);
            return res.status(201).json(sesion);
        } catch (error) {
            return next(error);
        }
    }

    async registrarColectivo(req, res, next) {
        try {
            validarCamposPermitidos(req.body, [...CREDENCIALES, ...CAMPOS_COLECTIVO]);
            const sesion = await this.autenticacionService.registrarColectivo(req.body);
            return res.status(201).json(sesion);
        } catch (error) {
            return next(error);
        }
    }

    async iniciarSesion(req, res, next) {
        try {
            validarCamposPermitidos(req.body, CREDENCIALES);
            const { email, password } = req.body;
            const sesion = await this.autenticacionService.iniciarSesion({ email, password });
            return res.status(200).json(sesion);
        } catch (error) {
            return next(error);
        }
    }

    async obtenerSesion(req, res, next) {
        try {
            const usuario = await this.autenticacionService.obtenerSesion(req.usuario.id);
            return res.status(200).json(usuario);
        } catch (error) {
            return next(error);
        }
    }
}

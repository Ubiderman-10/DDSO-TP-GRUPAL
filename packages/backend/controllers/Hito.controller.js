import { validarCamposPermitidos, colectivoAutenticado } from "./validaciones.js";

const CAMPOS_HITO = ["descripcion", "porcentajeConcrecion", "fecha"];

export class HitoController {
    constructor(proyectoService){
        this.proyectoService = proyectoService;
    }

    async listarHitos(req, res, next){
        try {
            const {proyectoId} = req.params;

            const hitos = await this.proyectoService.listarHitos(proyectoId);

            return res.status(200).json(hitos);
        } catch (error) {
            return next(error);
        }
    }

    async obtenerHito(req, res, next){
        try {
            const {proyectoId, hitoId} = req.params;

            const hito = await this.proyectoService.obtenerHito(proyectoId, hitoId);

            return res.status(200).json(hito);
        } catch (error) {
            return next(error);
        }
    }

    async agregarHito(req, res, next){
        try {
            validarCamposPermitidos(req.body, CAMPOS_HITO);

            const {descripcion, porcentajeConcrecion, fecha} = req.body;
            const {proyectoId} = req.params;

            const hito = await this.proyectoService.agregarHito({ proyectoId, colectivoId: colectivoAutenticado(req) }, {descripcion, porcentajeConcrecion, fecha});

            return res.status(201).json(hito);
        } catch (error) {
            return next(error);
        }
    }

    async actualizarHito(req, res, next){
        try {
            validarCamposPermitidos(req.body, CAMPOS_HITO);

            const {proyectoId, hitoId} = req.params;

            const hito = await this.proyectoService.actualizarHito({ proyectoId, hitoId, colectivoId: colectivoAutenticado(req) }, req.body);

            return res.status(200).json(hito);
        } catch (error) {
            return next(error);
        }
    }

    async eliminarHito(req, res, next){
        try {
            const {proyectoId, hitoId} = req.params;

            await this.proyectoService.eliminarHito({ proyectoId, hitoId, colectivoId: colectivoAutenticado(req) });

            return res.status(204).send();
        } catch (error) {
            return next(error);
        }
    }
}
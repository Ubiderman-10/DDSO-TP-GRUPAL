import { validarCamposPermitidos, colectivoAutenticado } from "./validaciones.js";

const CAMPOS_PERFIL = [
    "nombre", "descripcion", "unidadCompromiso", "cantidadHoras",
    "modalidadesColaboracion", "habilidadesRequeridas", "habilidadesOpcionales", "limiteColaboraciones",
];

export class PerfilController {
    constructor(perfilService) {
        this.perfilService = perfilService;
    }

    async listarPerfiles(req, res, next) {
        try {
            const { proyectoId } = req.params;
            const perfiles = await this.perfilService.listarPerfiles(proyectoId);
            return res.status(200).json(perfiles);
        } catch (error) {
            return next(error);
        }
    }

    async obtenerPerfil(req, res, next) {
        try {
            const { proyectoId, perfilId } = req.params;
            const perfil = await this.perfilService.obtenerPerfil(proyectoId, perfilId);
            return res.status(200).json(perfil);
        } catch (error) {
            return next(error);
        }
    }

    async crearPerfil(req, res, next) {
        try {
            validarCamposPermitidos(req.body, CAMPOS_PERFIL);

            const { proyectoId } = req.params;
            const perfil = await this.perfilService.crearPerfil({ proyectoId, colectivoId: colectivoAutenticado(req) }, req.body);
            return res.status(201).json(perfil);
        } catch (error) {
            return next(error);
        }
    }

    async actualizarPerfil(req, res, next) {
        try {
            validarCamposPermitidos(req.body, CAMPOS_PERFIL);

            const { proyectoId, perfilId } = req.params;
            const perfil = await this.perfilService.actualizarPerfil({ proyectoId, perfilId, colectivoId: colectivoAutenticado(req) }, req.body);
            return res.status(200).json(perfil);
        } catch (error) {
            return next(error);
        }
    }

    async eliminarPerfil(req, res, next) {
        try {
            const { proyectoId, perfilId } = req.params;
            await this.perfilService.eliminarPerfil({ proyectoId, perfilId, colectivoId: colectivoAutenticado(req) });
            return res.status(204).send();
        } catch (error) {
            return next(error);
        }
    }
}
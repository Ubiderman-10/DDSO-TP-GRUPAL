import { validarCamposPermitidos, colectivoAutenticado, personaAutenticada, textoDeQuery, enumeradoDeQuery, listaDeQuery } from "./validaciones.js";
import { ValidationError } from "../errors/ValidationError.js"
import { UnidadCompromiso, ModalidadColaboracion } from "../domain/Perfil.js";

export class ProyectoController {
    constructor(proyectoService) {
        this.proyectoService = proyectoService;
    }

    async crearProyecto(req, res, next) {
        try {
            const camposPermitidos = ["titulo", "descripcion", "enlaceSistemaEnFuncionamiento", "enlaceCodigoFuente", "busquedaAbierta", "busquedaAbiertaHasta", "fechaCierreProgramada"];
            validarCamposPermitidos(req.body, camposPermitidos);

            const colectivoId = colectivoAutenticado(req);
            const { titulo, descripcion, enlaceSistemaEnFuncionamiento, enlaceCodigoFuente, busquedaAbierta, busquedaAbiertaHasta, fechaCierreProgramada } = req.body;
            const proyecto = await this.proyectoService.crearProyecto({
                titulo, descripcion, colectivoId, enlaceSistemaEnFuncionamiento, enlaceCodigoFuente, busquedaAbierta, busquedaAbiertaHasta, fechaCierreProgramada
            });
            return res.status(201).json(proyecto);
        } catch (error) {
            return next(error);
        }
    }

    async actualizarProyecto(req, res, next) {
        try {
            const camposPermitidos = ["titulo", "descripcion", "enlaceSistemaEnFuncionamiento", "enlaceCodigoFuente", "busquedaAbierta", "busquedaAbiertaHasta", "fechaCierreProgramada"];
            validarCamposPermitidos(req.body, camposPermitidos);

            const proyecto = await this.proyectoService.actualizarProyecto({ proyectoId: req.params.proyectoId, colectivoId: colectivoAutenticado(req) }, req.body);
            return res.status(200).json(proyecto);
        } catch(error) {
            return next(error);
        }
    }

    async eliminarProyecto(req, res, next) {
        try {
            await this.proyectoService.eliminarProyecto({ proyectoId: req.params.proyectoId, colectivoId: colectivoAutenticado(req) });
            return res.status(204).send();
        } catch(error) {
            return next(error);
        }
    }

    async listarProyectos(req, res, next) {
        try {
            const page = this._parsearEnteroPositivo(req.query.page, "page", 1);
            const pageSize = this._parsearEnteroPositivo(req.query.limit, "limit", 10);
            const texto = textoDeQuery(req.query, "texto");
            const proyectos = await this.proyectoService.listarProyectos({ page, pageSize, texto });
            return res.status(200).json(proyectos);
        } catch(error) {
            return next(error);
        }
    }

    // Búsqueda de proyectos para la persona de la sesión, con filtros opcionales
    async buscarProyectosCompatibles(req, res, next) {
        try {
            const filtros = {
                texto: textoDeQuery(req.query, "texto"),
                // Una o varias habilidades (códigos separados por coma). `habilidad` sigue funcionando para una sola
                habilidades: [...listaDeQuery(req.query, "habilidades"), ...[textoDeQuery(req.query, "habilidad")].filter(Boolean)],
                orden: this._ordenDeQuery(req.query),
                unidadCompromiso: enumeradoDeQuery(req.query, "unidadCompromiso", UnidadCompromiso),
                modalidad: enumeradoDeQuery(req.query, "modalidad", ModalidadColaboracion),
            };
            const proyectos = await this.proyectoService.buscarProyectosParaPersonaColaboradora(personaAutenticada(req), filtros);
            return res.status(200).json(proyectos);
        } catch(error) {
            return next(error);
        }
    }

    async obtenerProyecto(req, res, next) {
        try {
            const proyecto = await this.proyectoService.obtenerProyecto(req.params.proyectoId);
            return res.status(200).json(proyecto);
        } catch(error) {
            return next(error);
        }
    }

    async cerrarProyecto(req, res, next) {
        try {
            const proyectoCerrado = await this.proyectoService.cerrarProyecto({ proyectoId: req.params.proyectoId, colectivoId: colectivoAutenticado(req) });
            return res.status(200).json(proyectoCerrado);
        } catch(error) {
            return next(error);
        }
    }

    // Orden por fecha de alta del proyecto: "recientes" (por defecto) o "antiguos"
    _ordenDeQuery(query) {
        const orden = textoDeQuery(query, "orden");
        if (orden !== undefined && !["recientes", "antiguos"].includes(orden)) {
            throw new ValidationError("El parámetro orden debe ser alguno de: recientes, antiguos");
        }
        return orden;
    }

    _parsearEnteroPositivo(valorQuery, nombreParametro, valorPorDefecto) {
        if(valorQuery === undefined) return valorPorDefecto;
        const numero = Number(valorQuery);
        if(!Number.isInteger(numero) || numero <= 0) {
            throw new ValidationError(`El parámetro ${nombreParametro} debe ser un entero positivo`);
        }
        return numero;
    }
}
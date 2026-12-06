import { ValidationError } from "../errors/ValidationError.js";
import { colectivoAutenticado, validarCamposPermitidos } from "./validaciones.js";

export class ColectivoController {
  constructor(colectivoServiceParam, notificacionService) {
    const service =
      colectivoServiceParam?.colectivoService || colectivoServiceParam;
    if (!service) {
      throw new Error("ColectivoService es requerido");
    }
    this.service = service;
    this.notificacionService = notificacionService;
  }

  crear = async (req, res, next) => {
    try {
      const { nombre, descripcion, tipo, pais, provincia, ciudad } =
        req.body || {};

      if (!nombre || typeof nombre !== "string" || !nombre.trim()) {
        throw new ValidationError("El nombre es requerido");
      }

      if (!descripcion || typeof descripcion !== "string" || !descripcion.trim()) {
        throw new ValidationError("La descripción es requerida");
      }

      if (!tipo) {
        throw new ValidationError("El tipo es requerido");
      }

      const nuevoColectivo = await this.service.crearColectivo({
        nombre,
        descripcion,
        tipo,
        pais,
        provincia,
        ciudad,
      });
      return res.status(201).json(nuevoColectivo);
    } catch (error) {
      if (typeof next === "function") return next(error);
      return res.status(error.statusCode || 400).json({ error: error.message });
    }
  };

  listar = async (req, res, next) => {
    try {
      const page = this._parsearEnteroPositivo(req.query?.page, "page", 1);
      const pageSize = this._parsearEnteroPositivo(req.query?.limit, "limit", 10);

      const colectivos = await this.service.listarColectivos({ page, pageSize });
      return res.status(200).json(colectivos);
    } catch (error) {
      if (typeof next === "function") return next(error);
      return res.status(error.statusCode || 500).json({ error: error.message });
    }
  };

  obtenerPorId = async (req, res, next) => {
    try {
      const { id } = req.params;
      const colectivo = await this.service.obtenerColectivoPorId(id);
      return res.status(200).json(colectivo);
    } catch (error) {
      if (typeof next === "function") return next(error);
      return res.status(error.statusCode || 404).json({ error: error.message });
    }
  };

  obtenerMiColectivo = async (req, res, next) => {
    try {
      const id = req.usuario?.colectivoId;
      if (!id) {
        throw new ValidationError("No hay un colectivo asociado a la sesión");
      }
      const colectivo = await this.service.obtenerColectivoPorId(id);
      return res.status(200).json(colectivo);
    } catch (error) {
      if (typeof next === "function") return next(error);
      return res.status(error.statusCode || 404).json({ error: error.message });
    }
  };

  actualizarMiColectivo = async (req, res, next) => {
    try {
      const id = req.usuario?.colectivoId;
      if (!id) {
        throw new ValidationError("No hay un colectivo asociado a la sesión");
      }
      const { nombre, descripcion, tipo, pais, provincia, ciudad } = req.body || {};
      const colectivoActualizado = await this.service.actualizarColectivo(id, {
        nombre,
        descripcion,
        tipo,
        pais,
        provincia,
        ciudad,
      });
      return res.status(200).json(colectivoActualizado);
    } catch (error) {
      if (typeof next === "function") return next(error);
      return res.status(error.statusCode || 400).json({ error: error.message });
    }
  };

  agregarProyecto = async (req, res, next) => {
    try {
      const { id } = req.params;
      const { proyecto } = req.body || {};

      if (!proyecto) {
        throw new ValidationError("El proyecto es requerido");
      }

      const colectivoActualizado = await this.service.agregarProyectoAColectivo(
        id,
        proyecto,
      );
      return res.status(200).json(colectivoActualizado);
    } catch (error) {
      if (typeof next === "function") return next(error);
      return res.status(error.statusCode || 400).json({ error: error.message });
    }
  };

  // Contacto interno desde la sesión del colectivo, a una o varias personas. 201 si salió al menos un mensaje;
  // si no salió ninguno, 422 con el mismo detalle por destinataria (status y message, como cualquier otro error)
  contactar = async (req, res, next) => {
    try {
      validarCamposPermitidos(req.body, ["personaColaboradoraIds", "perfilId", "contenido"]);
      const { personaColaboradoraIds, perfilId, contenido } = req.body;

      const resultado = await this.notificacionService.contactarColaboradoras({
        colectivoId: colectivoAutenticado(req),
        personaColaboradoraIds,
        perfilId,
        contenido,
      });

      if (resultado.enviados === 0) {
        const motivos = [...new Set(resultado.resultados.map((r) => r.motivo))].join(". ");
        return res.status(422).json({ status: 422, message: `No se envió ningún mensaje: ${motivos}`, ...resultado });
      }
      return res.status(201).json(resultado);
    } catch (error) {
      return next(error);
    }
  };

  // Mensajes que envió el colectivo de la sesión
  listarMisNotificaciones = async (req, res, next) => {
    try {
      const page = this._parsearEnteroPositivo(req.query?.page, "page", 1);
      const pageSize = this._parsearEnteroPositivo(req.query?.limit, "limit", 10);

      const notificaciones = await this.notificacionService.obtenerNotificacionesDeColectivo(colectivoAutenticado(req), { page, pageSize });
      return res.status(200).json(notificaciones);
    } catch (error) {
      if (typeof next === "function") return next(error);
      return res.status(error.statusCode || 404).json({ error: error.message });
    }
  };

  buscarColaboradoresParaPerfil = async (req, res, next) => {
    try {
      const { proyectoId, perfilId } = req.params;
      const tienePaginacion = req.query?.page !== undefined || req.query?.limit !== undefined;
      const page = tienePaginacion ? this._parsearEnteroPositivo(req.query?.page, "page", 1) : undefined;
      const pageSize = tienePaginacion ? this._parsearEnteroPositivo(req.query?.limit, "limit", 10) : undefined;

      const colaboradores = await this.service.buscarColaboradoresParaPerfil({
        proyectoId,
        perfilId,
        colectivoId: colectivoAutenticado(req),
        page,
        pageSize,
      });
      return res.status(200).json(colaboradores);
    } catch (error) {
      if (typeof next === "function") return next(error);
      return res.status(error.statusCode || 400).json({ error: error.message });
    }
  };

  _parsearEnteroPositivo(valorQuery, nombreParametro, valorPorDefecto) {
    if (valorQuery === undefined) return valorPorDefecto;
    const numero = Number(valorQuery);
    if (!Number.isInteger(numero) || numero <= 0) {
      throw new ValidationError(`El parámetro ${nombreParametro} debe ser un entero positivo`);
    }
    return numero;
  }
}

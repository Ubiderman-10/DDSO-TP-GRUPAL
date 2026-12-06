import { colectivoAutenticado } from "./validaciones.js";

// El colectivo que consulta sale siempre de la sesión (req.usuario), nunca del body ni de la URL
export class ContactoController {
    constructor(contactoService) {
        this.contactoService = contactoService;
    }

    async obtenerDatosDeContacto(req, res, next) {
        try {
            const datos = await this.contactoService.obtenerDatosDeContacto({
                personaColaboradoraId: req.params.id,
                colectivoId: colectivoAutenticado(req),
            });
            return res.status(200).json(datos);
        } catch (error) {
            return next(error);
        }
    }
}

// Endpoint público: no lee la sesión ni ningún parámetro
export class EstadisticasController {
    constructor(estadisticasService) {
        this.estadisticasService = estadisticasService;
    }

    async obtenerEstadisticas(req, res, next) {
        try {
            return res.status(200).json(await this.estadisticasService.obtenerEstadisticas());
        } catch (error) {
            return next(error);
        }
    }
}

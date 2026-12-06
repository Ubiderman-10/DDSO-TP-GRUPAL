export class HabilidadController {
    constructor(habilidadService) {
        this.habilidadService = habilidadService;
    }

    async crearHabilidad(req, res, next) {
        try {
            const { titulo, descripcion } = req.body;
            const habilidad = await this.habilidadService.crearHabilidad({ titulo, descripcion });
            return res.status(201).json(habilidad);
        } catch (error) {
            return next(error);
        }
    }

    async listarHabilidades(req, res, next) {
        try {
            const habilidades = await this.habilidadService.listarHabilidades();
            return res.status(200).json(habilidades);
        } catch (error) {
            return next(error);
        }
    }
}

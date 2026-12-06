export class TimelineController {
  constructor(timelineService) {
    this.timelineService = timelineService;
  }

  // Público: no necesita sesión
  async obtenerLineaDeTiempo(req, res, next) {
    try {
      const linea = await this.timelineService.obtenerLineaDeTiempo(req.params.colectivoId);
      return res.status(200).json(linea);
    } catch (error) {
      return next(error);
    }
  }
}

export class RssController {
  constructor(rssService) {
    this.rssService = rssService;
  }

  async obtenerFeed(req, res, next) {
    try {
      const frontendOrigen = process.env.FRONTEND_URL || (process.env.ALLOWED_ORIGINS ? process.env.ALLOWED_ORIGINS.split(",")[0].trim() : null);
      // Detrás de un proxy (Render) el protocolo puede venir como "https,http": vale el primero
      const protocolo = String(req.headers["x-forwarded-proto"] || req.protocol || "http").split(",")[0].trim();
      const host = req.get("host") || "localhost:8000";
      const origenApi = `${protocolo}://${host}`;
      // Los enlaces de cada novedad van al sitio (frontend); el feed se anuncia a sí mismo con la dirección de la API
      const baseUrl = frontendOrigen || origenApi;
      const feedUrl = `${origenApi}${req.originalUrl.split("?")[0]}`;

      const xml = await this.rssService.generarFeed({ baseUrl, feedUrl });

      res.set("Content-Type", "application/rss+xml; charset=utf-8");
      return res.status(200).send(xml);
    } catch (error) {
      next(error);
    }
  }
}

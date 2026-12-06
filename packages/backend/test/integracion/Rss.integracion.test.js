import express from "express";
import request from "supertest";
import { errorHandler } from "../../middleware/errorHandler.js";
import { crearRssRouter } from "../../routes/Rss.routes.js";
import { RssController } from "../../controllers/Rss.controller.js";
import { RssService } from "../../services/Rss.service.js";

describe("Integración RSS Feed: GET /rss", () => {
  let app;

  beforeEach(() => {
    const colectivoRepository = {
      buscarTodosLosColectivos: async () => [
        {
          _id: "col-1",
          nombre: "Huerta Comunitaria",
          descripcion: "Huerta agroecológica barrial",
          tipo: { nombre: "Asamblea" },
          createdAt: new Date("2026-11-01T10:00:00Z"),
        },
      ],
    };

    const proyectoRepository = {
      buscarProyectosPaginado: async () => ({
        items: [
          {
            _id: "proy-1",
            titulo: "Software de Riego Autónomo",
            descripcion: "Sistema de control de riego comunitario",
            fechaAlta: new Date("2026-11-05T12:00:00Z"),
            colectivo: { nombre: "Huerta Comunitaria" },
          },
        ],
      }),
    };

    const rssService = new RssService({ colectivoRepository, proyectoRepository, baseUrl: "http://localhost:3000" });
    const rssController = new RssController(rssService);

    app = express();
    app.use(express.json());
    app.use("/rss", crearRssRouter(rssController));
    app.use(errorHandler);
  });

  it("responde 200 con Content-Type application/rss+xml y contiene el feed", async () => {
    const respuesta = await request(app)
      .get("/rss")
      .expect(200)
      .expect("Content-Type", /application\/rss\+xml/);

    expect(respuesta.text).toContain("<rss version=\"2.0\"");
    expect(respuesta.text).toContain("<title>Código a Voluntad - Colectivos y Proyectos</title>");
    expect(respuesta.text).toContain("Nuevo proyecto: Software de Riego Autónomo");
    expect(respuesta.text).toContain("Nuevo colectivo: Huerta Comunitaria");
  });

  it("responde igualmente en el alias /rss/feed.xml", async () => {
    const respuesta = await request(app)
      .get("/rss/feed.xml")
      .expect(200)
      .expect("Content-Type", /application\/rss\+xml/);

    expect(respuesta.text).toContain("<rss version=\"2.0\"");
  });

  describe("direcciones del feed", () => {
    const original = { FRONTEND_URL: process.env.FRONTEND_URL, ALLOWED_ORIGINS: process.env.ALLOWED_ORIGINS };

    afterEach(() => {
      for (const [clave, valor] of Object.entries(original)) {
        if (valor === undefined) delete process.env[clave];
        else process.env[clave] = valor;
      }
    });

    it("los enlaces de las novedades van al frontend y rel=self a la propia API", async () => {
      process.env.FRONTEND_URL = "https://front.ejemplo.org/";

      const { text } = await request(app).get("/rss").expect(200);

      expect(text).toContain("<link>https://front.ejemplo.org/proyectos/proy-1</link>");
      expect(text).toContain("<link>https://front.ejemplo.org/colectivos/col-1/linea-de-tiempo</link>");
      expect(text).toMatch(/<atom:link href="http:\/\/127\.0\.0\.1:\d+\/rss" rel="self"/);
    });

    it("el alias /rss/feed.xml se anuncia con su propia dirección", async () => {
      const { text } = await request(app).get("/rss/feed.xml").expect(200);

      expect(text).toMatch(/<atom:link href="http:\/\/127\.0\.0\.1:\d+\/rss\/feed\.xml" rel="self"/);
    });

    it("detrás de un proxy usa el primer protocolo de x-forwarded-proto", async () => {
      delete process.env.FRONTEND_URL;
      delete process.env.ALLOWED_ORIGINS;

      const { text } = await request(app).get("/rss").set("X-Forwarded-Proto", "https,http").expect(200);

      expect(text).toMatch(/<atom:link href="https:\/\/127\.0\.0\.1:\d+\/rss" rel="self"/);
      expect(text).toMatch(/<link>https:\/\/127\.0\.0\.1:\d+\/proyectos\/proy-1<\/link>/);
    });
  });
});

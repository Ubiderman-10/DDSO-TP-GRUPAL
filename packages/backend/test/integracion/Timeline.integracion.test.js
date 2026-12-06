import express from "express";
import request from "supertest";
import { errorHandler } from "../../middleware/errorHandler.js";
import { crearTimelineRoutes } from "../../routes/Timeline.routes.js";
import { TimelineController } from "../../controllers/Timeline.controller.js";
import { TimelineService } from "../../services/Timeline.service.js";
import { Proyecto } from "../../domain/Proyecto.js";
import { Hito } from "../../domain/Hito.js";

describe("Integración línea de tiempo: GET /colectivos/:colectivoId/linea-de-tiempo", () => {
  let app;

  beforeEach(() => {
    const colectivo = { id: "c1", nombre: "Red Solidaria Sur" };
    const proyecto = new Proyecto({ titulo: "Mapa de comedores", descripcion: "Mapa web", colectivo });
    proyecto.id = "p1";
    proyecto.fechaAlta = new Date("2026-03-01T00:00:00Z");
    proyecto.agregarHito(new Hito({ descripcion: "Relevamiento", porcentajeConcrecion: 30, fecha: "2026-05-10", proyecto }));

    const timelineService = new TimelineService({
      colectivoRepository: { buscarColectivoPorId: async (id) => (id === "c1" ? colectivo : null) },
      proyectoRepository: { buscarDeColectivo: async () => [proyecto] },
      postulacionRepository: {
        buscarColaboracionesDeProyectos: async () => [
          {
            proyecto: "p1",
            perfil: { nombre: "Tester" },
            estado: "Baja",
            fechaRevision: new Date("2026-05-20T00:00:00Z"),
            fechaBaja: new Date("2026-06-01T00:00:00Z"),
            origenBaja: "Colectivo",
          },
        ],
      },
    });

    app = express();
    app.use(express.json());
    app.use("/colectivos/:colectivoId/linea-de-tiempo", crearTimelineRoutes(new TimelineController(timelineService)));
    app.use(errorHandler);
  });

  it("es público: responde 200 sin sesión con los eventos del colectivo, del más reciente al más antiguo", async () => {
    const respuesta = await request(app).get("/colectivos/c1/linea-de-tiempo").expect(200);

    expect(respuesta.body.colectivoNombre).toBe("Red Solidaria Sur");
    expect(respuesta.body.eventos.map((e) => e.tipo)).toEqual(["COLABORACION_CERRADA", "COLABORACION_ACEPTADA", "LOGRO", "PROYECTO_CREADO"]);
    expect(respuesta.body.eventos[0]).toMatchObject({ perfilNombre: "Tester", origenBaja: "Colectivo", proyectoTitulo: "Mapa de comedores" });
  });

  it("responde 404 si el colectivo no existe", async () => {
    const respuesta = await request(app).get("/colectivos/inexistente/linea-de-tiempo").expect(404);

    expect(respuesta.body.message).toMatch(/no existe/);
  });
});

import express from "express";
import request from "supertest";
import { errorHandler } from "../../middleware/errorHandler.js";
import { crearEstadisticasRouter } from "../../routes/Estadisticas.routes.js";
import { EstadisticasController } from "../../controllers/Estadisticas.controller.js";
import { EstadisticasService } from "../../services/Estadisticas.service.js";

// GET /estadisticas atravesando ruta → controller → service con un pedido HTTP real (supertest).
// Solo se reemplaza el repositorio (las agregaciones de Mongo).
function crearApp(repositorio) {
  const app = express();
  app.use(express.json());
  app.use("/estadisticas", crearEstadisticasRouter(new EstadisticasController(new EstadisticasService(repositorio))));
  app.use(errorHandler);
  return app;
}

const repositorio = {
  contarProyectosPorEstado: async () => [{ _id: "Publicado", cantidad: 3 }, { _id: "Cerrado", cantidad: 1 }],
  contarProyectosRecibiendoPostulaciones: async () => 3,
  contarColectivos: async () => 3,
  contarPersonasColaboradoras: async () => 12,
  contarPerfiles: async () => 7,
  contarPostulacionesPorEstado: async () => [{ _id: "Aceptada", cantidad: 4, anonimas: 1 }],
  habilidadesMasPedidas: async () => [{ codigo: "testing_e2e_con_cypress", titulo: "Testing E2E con Cypress", perfiles: 3 }],
};

describe("Integración: GET /estadisticas", () => {
  test("es público: responde 200 sin token, con JSON", async () => {
    const respuesta = await request(crearApp(repositorio)).get("/estadisticas");

    expect(respuesta.status).toBe(200);
    expect(respuesta.headers["content-type"]).toMatch(/application\/json/);
    expect(respuesta.body.proyectos).toEqual({ total: 4, publicados: 3, cerrados: 1, recibiendoPostulaciones: 3 });
    expect(respuesta.body.postulaciones.porEstado).toEqual({ Pendiente: 0, Aceptada: 4, Rechazada: 0, Baja: 0 });
    expect(respuesta.body.habilidadesMasPedidas[0].titulo).toBe("Testing E2E con Cypress");
    expect(new Date(respuesta.body.generadoEl).getTime()).not.toBeNaN();
  });

  test("solo expone números agregados: ningún campo con datos de personas", async () => {
    const respuesta = await request(crearApp(repositorio)).get("/estadisticas");

    expect(JSON.stringify(respuesta.body)).not.toMatch(/email|mediosDeContacto|nombreFantasia|personaColaboradoraId/);
  });

  test("si falla la base, responde 500 con el formato de error de la API (sin detalles internos)", async () => {
    const roto = { ...repositorio, contarColectivos: async () => { throw new Error("se cayó la base"); } };

    const respuesta = await request(crearApp(roto)).get("/estadisticas");

    expect(respuesta.status).toBe(500);
    expect(respuesta.body).toEqual({ status: "error", message: "Error interno del servidor" });
  });
});

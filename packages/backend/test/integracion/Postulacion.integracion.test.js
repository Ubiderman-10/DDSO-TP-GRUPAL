import express from "express";
import request from "supertest";
import { cargarUsuario } from "../../middleware/autenticacion.js";
import { errorHandler } from "../../middleware/errorHandler.js";
import { crearPostulacionesDePerfilRouter } from "../../routes/Postulacion.routes.js";
import { PostulacionController } from "../../controllers/Postulacion.controller.js";
import { PostulacionService } from "../../services/Postulacion.service.js";
import { AutenticacionService } from "../../services/Autenticacion.service.js";
import { EmisorDeTokens } from "../../services/autenticacion/EmisorDeTokens.js";
import { RolUsuario } from "../../domain/Usuario.js";
import { Proyecto } from "../../domain/Proyecto.js";
import { Perfil, UnidadCompromiso, ModalidadColaboracion } from "../../domain/Perfil.js";
import { Habilidad } from "../../domain/Habilidad.js";
import { PersonaColaboradora } from "../../domain/PersonaColaboradora.js";

// Test de integración de la capa de controladores: POST /proyectos/:proyectoId/perfiles/:perfilId/postulaciones.
// Se manda un pedido HTTP de verdad (supertest, sin levantar el servidor) y atraviesa todas las capas reales:
// express.json → middleware de sesión (verifica el JWT) → requerirRol → ruta → controller → service → dominio,
// y el errorHandler traduce los errores a códigos HTTP. Lo único reemplazado es la persistencia (repositorios en
// memoria), para no depender de Mongo. No usa index.js: arma la app con las mismas piezas y los mismos prefijos.

const SECRETO = "secreto-solo-para-tests";
const URL = "/proyectos/proyecto-1/perfiles/perfil-1/postulaciones";

const habilidad = (titulo) => new Habilidad({ titulo, codigo: Habilidad.codigoDesdeTitulo(titulo) });
const cypress = habilidad("Testing E2E con Cypress");
const react = habilidad("Desarrollo Web React");

function crearEscenario() {
  const proyecto = new Proyecto({ titulo: "Mapa de comedores comunitarios", descripcion: "Mapa web", colectivo: { id: "colectivo-1" } });
  proyecto.id = "proyecto-1";
  proyecto.actualizarBusqueda({ busquedaAbierta: true });

  const perfil = new Perfil({
    nombre: "Tester",
    descripcion: "Pruebas de punta a punta",
    unidadCompromiso: UnidadCompromiso.HORAS_MENSUALES,
    cantidadHoras: 5,
    modalidadesColaboracion: [ModalidadColaboracion.GRATUITA],
    habilidadesRequeridas: [cypress],
    habilidadesOpcionales: [],
    limiteColaboraciones: 1,
    proyecto,
  });
  perfil.id = "perfil-1";

  const persona = (id, habilidades) => Object.assign(new PersonaColaboradora({ nombreFantasia: id, habilidades }), { id });
  const personas = [persona("nube", [cypress, react]), persona("zorzal", [react])];

  // Repositorios en memoria: lo único que no es real
  const postulaciones = [];
  const repositorios = {
    postulacion: {
      guardarPostulacion: async (postulacion) => {
        postulacion.id ??= `postulacion-${postulaciones.length + 1}`;
        postulaciones.push(postulacion);
        return postulacion;
      },
      buscarDePersonaEnProyecto: async (personaId, proyectoId) =>
        postulaciones.filter((p) => p.personaColaboradora.id === personaId && p.proyecto.id === proyectoId),
    },
    perfil: { buscarPerfilDeProyecto: async (proyectoId, perfilId) => (proyectoId === proyecto.id && perfilId === perfil.id ? perfil : null) },
    proyecto: { buscarProyectoPorId: async (id) => (id === proyecto.id ? proyecto : null) },
    persona: { buscarPersonaPorId: async (id) => personas.find((p) => p.id === id) ?? null },
  };

  // Las piezas reales, armadas igual que en index.js
  const emisorDeTokens = new EmisorDeTokens({ secreto: SECRETO });
  const autenticacionService = new AutenticacionService({ emisorDeTokens });
  const postulacionService = new PostulacionService(repositorios.postulacion, repositorios.perfil, repositorios.proyecto, repositorios.persona);

  const app = express();
  app.use(express.json());
  app.use(cargarUsuario(autenticacionService));
  app.use("/proyectos/:proyectoId/perfiles/:perfilId/postulaciones", crearPostulacionesDePerfilRouter(new PostulacionController(postulacionService)));
  app.use(errorHandler);

  // Un token como el que devuelve el login (mismo emisor, mismos datos)
  const tokenDe = ({ rol, personaColaboradoraId = null, colectivoId = null }) =>
    emisorDeTokens.emitir({ sub: `usuario-${personaColaboradoraId ?? colectivoId}`, rol, personaColaboradoraId, colectivoId });

  return { app, proyecto, postulaciones, tokenDe };
}

describe("Integración: POST /proyectos/:proyectoId/perfiles/:perfilId/postulaciones", () => {
  let app;
  let proyecto;
  let postulaciones;
  let tokenDe;
  let tokenNube;

  beforeEach(() => {
    ({ app, proyecto, postulaciones, tokenDe } = crearEscenario());
    tokenNube = tokenDe({ rol: RolUsuario.PERSONA_COLABORADORA, personaColaboradoraId: "nube" });
  });

  const postular = (token, cuerpo = {}) => {
    const pedido = request(app).post(URL);
    return (token ? pedido.set("Authorization", `Bearer ${token}`) : pedido).send(cuerpo);
  };

  test("201: una colaboradora con una habilidad requerida se postula y queda pendiente, anónima si lo pidió", async () => {
    const respuesta = await postular(tokenNube, { esAnonima: true });

    expect(respuesta.status).toBe(201);
    expect(respuesta.body).toMatchObject({
      perfilId: "perfil-1",
      proyectoId: "proyecto-1",
      personaColaboradoraId: "nube",
      estado: "Pendiente",
      esAnonima: true,
    });
    expect(postulaciones).toHaveLength(1);
  });

  test("201: sin cuerpo, la postulación es pública", async () => {
    const respuesta = await postular(tokenNube);

    expect(respuesta.status).toBe(201);
    expect(respuesta.body.esAnonima).toBe(false);
  });

  test("401: sin token de sesión", async () => {
    const respuesta = await postular(null, {});

    expect(respuesta.status).toBe(401);
    expect(postulaciones).toHaveLength(0);
  });

  test("401: con un token que no firmó el servidor", async () => {
    const falso = new EmisorDeTokens({ secreto: "otro-secreto" }).emitir({ sub: "x", rol: RolUsuario.PERSONA_COLABORADORA, personaColaboradoraId: "nube" });

    const respuesta = await postular(falso);

    expect(respuesta.status).toBe(401);
    expect(respuesta.body.message).toBe("El token de sesión no es válido");
  });

  test("403: un colectivo no puede postularse", async () => {
    const respuesta = await postular(tokenDe({ rol: RolUsuario.COLECTIVO, colectivoId: "colectivo-1" }));

    expect(respuesta.status).toBe(403);
    expect(postulaciones).toHaveLength(0);
  });

  test("422: sin ninguna de las habilidades requeridas", async () => {
    const respuesta = await postular(tokenDe({ rol: RolUsuario.PERSONA_COLABORADORA, personaColaboradoraId: "zorzal" }));

    expect(respuesta.status).toBe(422);
    expect(respuesta.body.message).toMatch(/no tenés ninguna de las habilidades requeridas/);
  });

  test("409: no puede postularse dos veces al mismo perfil", async () => {
    await postular(tokenNube);

    const respuesta = await postular(tokenNube);

    expect(respuesta.status).toBe(409);
    expect(respuesta.body.message).toMatch(/Ya tenés una postulación/);
    expect(postulaciones).toHaveLength(1);
  });

  test("409: con la búsqueda de colaboraciones cerrada (pantalla desactualizada, Caso 3)", async () => {
    proyecto.actualizarBusqueda({ busquedaAbierta: false });

    const respuesta = await postular(tokenNube);

    expect(respuesta.status).toBe(409);
    expect(respuesta.body.message).toMatch(/no está abierta/);
  });

  test("404: el perfil no existe en ese proyecto", async () => {
    const respuesta = await request(app)
      .post("/proyectos/proyecto-1/perfiles/otro-perfil/postulaciones")
      .set("Authorization", `Bearer ${tokenNube}`)
      .send({});

    expect(respuesta.status).toBe(404);
  });

  test("400: el cuerpo trae un campo no permitido (no se puede elegir la persona por el body)", async () => {
    const respuesta = await postular(tokenNube, { esAnonima: false, personaColaboradoraId: "otra" });

    expect(respuesta.status).toBe(400);
    expect(respuesta.body.message).toMatch(/personaColaboradoraId/);
    expect(postulaciones).toHaveLength(0);
  });

  test("las respuestas de error tienen el formato único del errorHandler", async () => {
    const respuesta = await postular(tokenNube, { personaColaboradoraId: "otra" });

    expect(respuesta.headers["content-type"]).toMatch(/application\/json/);
    expect(respuesta.body).toEqual(expect.objectContaining({ status: "fail", message: expect.any(String) }));
  });
});

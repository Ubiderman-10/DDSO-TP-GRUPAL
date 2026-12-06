import { jest } from "@jest/globals";
import { EstadisticasRepository } from "../../repository/Estadisticas.repository.js";

const ACTIVO = { eliminado: { $ne: true } };

// Los modelos reales usan MongoDB: acá se reemplazan por falsos que registran qué se les pidió
const modeloFalso = () => ({ aggregate: jest.fn(async () => []), countDocuments: jest.fn(async () => 0) });

describe("EstadisticasRepository", () => {
  let modelos;
  let repositorio;

  beforeEach(() => {
    modelos = { proyecto: modeloFalso(), colectivo: modeloFalso(), persona: modeloFalso(), perfil: modeloFalso(), postulacion: modeloFalso() };
    repositorio = new EstadisticasRepository(modelos);
  });

  const pipeline = (modelo) => modelo.aggregate.mock.calls[0][0];
  const etapa = (pasos, nombre) => pasos.find((paso) => nombre in paso)?.[nombre];

  test("los proyectos se agrupan por estado con una agregación, sin los dados de baja", async () => {
    await repositorio.contarProyectosPorEstado();

    const pasos = pipeline(modelos.proyecto);
    expect(etapa(pasos, "$match")).toEqual(ACTIVO);
    expect(etapa(pasos, "$group")).toEqual({ _id: "$estado", cantidad: { $sum: 1 } });
  });

  test("los que reciben postulaciones usan la misma regla que la búsqueda (publicado, activo, búsqueda abierta y sin vencer)", async () => {
    const ahora = new Date("2026-11-14T12:00:00Z");

    await repositorio.contarProyectosRecibiendoPostulaciones(ahora);

    const filtro = modelos.proyecto.countDocuments.mock.calls[0][0];
    expect(filtro).toMatchObject({ estado: "Publicado", ...ACTIVO, busquedaAbierta: true });
    expect(filtro.$or).toEqual([{ busquedaAbiertaHasta: null }, { busquedaAbiertaHasta: { $gte: ahora } }]);
    expect(filtro.fechaCierreProgramada).toEqual({ $not: { $lte: ahora } });
  });

  test("las postulaciones se agrupan por estado y cuentan las anónimas", async () => {
    await repositorio.contarPostulacionesPorEstado();

    expect(etapa(pipeline(modelos.postulacion), "$group")).toEqual({
      _id: "$estado",
      cantidad: { $sum: 1 },
      anonimas: { $sum: { $cond: ["$esAnonima", 1, 0] } },
    });
  });

  test("las habilidades más pedidas: solo perfiles activos, por habilidad requerida, con su título, ordenadas y limitadas", async () => {
    await repositorio.habilidadesMasPedidas(5);

    const pasos = pipeline(modelos.perfil);
    expect(pasos.map((paso) => Object.keys(paso)[0])).toEqual(["$match", "$unwind", "$group", "$lookup", "$unwind", "$sort", "$limit", "$project"]);
    expect(etapa(pasos, "$match")).toEqual(ACTIVO);
    expect(etapa(pasos, "$lookup")).toMatchObject({ from: "habilidades", localField: "_id", foreignField: "_id" });
    expect(etapa(pasos, "$sort")).toEqual({ perfiles: -1, "habilidad.titulo": 1 });
    expect(etapa(pasos, "$limit")).toBe(5);
  });

  test("los perfiles se cuentan sin los dados de baja", async () => {
    await repositorio.contarPerfiles();

    expect(modelos.perfil.countDocuments).toHaveBeenCalledWith(ACTIVO);
  });

  test("ninguna agregación devuelve datos de personas: no se agrupa ni se proyecta por persona", async () => {
    await Promise.all([repositorio.contarProyectosPorEstado(), repositorio.contarPostulacionesPorEstado(), repositorio.habilidadesMasPedidas()]);

    const todo = JSON.stringify([pipeline(modelos.proyecto), pipeline(modelos.postulacion), pipeline(modelos.perfil)]);
    expect(todo).not.toMatch(/personaColaboradora|nombre|email|mediosDeContacto/);
  });
});

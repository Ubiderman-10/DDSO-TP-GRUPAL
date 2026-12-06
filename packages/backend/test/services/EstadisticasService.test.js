import { EstadisticasService } from "../../services/Estadisticas.service.js";

// Un repositorio falso que devuelve lo que devolverían las agregaciones de Mongo
const repositorioCon = (datos = {}) => ({
  contarProyectosPorEstado: async () => datos.proyectosPorEstado ?? [],
  contarProyectosRecibiendoPostulaciones: async () => datos.recibiendoPostulaciones ?? 0,
  contarColectivos: async () => datos.colectivos ?? 0,
  contarPersonasColaboradoras: async () => datos.personas ?? 0,
  contarPerfiles: async () => datos.perfiles ?? 0,
  contarPostulacionesPorEstado: async () => datos.postulacionesPorEstado ?? [],
  habilidadesMasPedidas: async () => datos.habilidades ?? [],
});

const CYPRESS = { codigo: "testing_e2e_con_cypress", titulo: "Testing E2E con Cypress", perfiles: 3 };

describe("EstadisticasService", () => {
  test("arma las estadísticas con los resultados de las agregaciones (datos del seed de la evaluación)", async () => {
    const ahora = new Date("2026-11-14T12:00:00Z");
    const service = new EstadisticasService(repositorioCon({
      proyectosPorEstado: [{ _id: "Publicado", cantidad: 3 }, { _id: "Cerrado", cantidad: 1 }],
      recibiendoPostulaciones: 3,
      colectivos: 3,
      personas: 12,
      perfiles: 7,
      postulacionesPorEstado: [
        { _id: "Pendiente", cantidad: 2, anonimas: 0 },
        { _id: "Aceptada", cantidad: 4, anonimas: 1 },
        { _id: "Rechazada", cantidad: 1, anonimas: 0 },
      ],
      habilidades: [CYPRESS],
    }));

    const estadisticas = await service.obtenerEstadisticas(ahora);

    expect(estadisticas).toEqual({
      proyectos: { total: 4, publicados: 3, cerrados: 1, recibiendoPostulaciones: 3 },
      colectivos: 3,
      personasColaboradoras: 12,
      perfiles: 7,
      postulaciones: {
        total: 7,
        porEstado: { Pendiente: 2, Aceptada: 4, Rechazada: 1, Baja: 0 },
        colaboracionesActivas: 4,
        anonimas: 1,
      },
      habilidadesMasPedidas: [CYPRESS],
      generadoEl: ahora,
    });
  });

  test("los estados sin datos salen en 0: la respuesta tiene siempre la misma forma", async () => {
    const service = new EstadisticasService(repositorioCon({
      proyectosPorEstado: [{ _id: "Publicado", cantidad: 2 }],
      postulacionesPorEstado: [{ _id: "Baja", cantidad: 1, anonimas: 0 }],
    }));

    const { proyectos, postulaciones } = await service.obtenerEstadisticas();

    expect(proyectos).toMatchObject({ total: 2, publicados: 2, cerrados: 0 });
    expect(postulaciones.porEstado).toEqual({ Pendiente: 0, Aceptada: 0, Rechazada: 0, Baja: 1 });
  });

  test("con la plataforma vacía todo da 0 y no falla", async () => {
    const service = new EstadisticasService(repositorioCon());

    const estadisticas = await service.obtenerEstadisticas();

    expect(estadisticas.proyectos).toEqual({ total: 0, publicados: 0, cerrados: 0, recibiendoPostulaciones: 0 });
    expect(estadisticas.postulaciones).toEqual({
      total: 0,
      porEstado: { Pendiente: 0, Aceptada: 0, Rechazada: 0, Baja: 0 },
      colaboracionesActivas: 0,
      anonimas: 0,
    });
    expect(estadisticas.habilidadesMasPedidas).toEqual([]);
  });

  test("ignora un estado desconocido en vez de sumarlo a otro", async () => {
    const service = new EstadisticasService(repositorioCon({
      postulacionesPorEstado: [{ _id: "Inventado", cantidad: 5 }, { _id: "Pendiente", cantidad: 1 }],
    }));

    const { postulaciones } = await service.obtenerEstadisticas();

    expect(postulaciones.porEstado).toEqual({ Pendiente: 1, Aceptada: 0, Rechazada: 0, Baja: 0 });
    expect(postulaciones.total).toBe(1);
  });

  test("le pasa la fecha actual a la consulta de proyectos que reciben postulaciones", async () => {
    let fechaRecibida;
    const repositorio = { ...repositorioCon(), contarProyectosRecibiendoPostulaciones: async (ahora) => { fechaRecibida = ahora; return 0; } };
    const ahora = new Date("2026-11-14T12:00:00Z");

    await new EstadisticasService(repositorio).obtenerEstadisticas(ahora);

    expect(fechaRecibida).toBe(ahora);
  });
});

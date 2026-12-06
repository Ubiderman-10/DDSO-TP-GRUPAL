import { TimelineService, TipoEvento } from "../../services/Timeline.service.js";
import { Proyecto } from "../../domain/Proyecto.js";
import { Hito } from "../../domain/Hito.js";
import { NotFoundError } from "../../errors/NotFoundError.js";

const COLECTIVO = { id: "c1", nombre: "Red Solidaria Sur" };

function proyecto({ id, titulo, fechaAlta, hitos = [] }) {
  const p = new Proyecto({ titulo, descripcion: "Descripción", colectivo: COLECTIVO });
  p.id = id;
  p.fechaAlta = new Date(fechaAlta);
  hitos.forEach(({ descripcion, porcentajeConcrecion, fecha, eliminado }) => {
    const hito = p.agregarHito(new Hito({ descripcion, porcentajeConcrecion, fecha, proyecto: p }));
    if (eliminado) hito.eliminado = true;
  });
  return p;
}

describe("TimelineService", () => {
  let proyectos;
  let colaboraciones;
  let consultadosParaColaboraciones;
  let service;

  beforeEach(() => {
    proyectos = [];
    colaboraciones = [];
    consultadosParaColaboraciones = null;
    service = new TimelineService({
      colectivoRepository: { buscarColectivoPorId: async (id) => (id === "c1" ? COLECTIVO : null) },
      proyectoRepository: { buscarDeColectivo: async () => proyectos },
      postulacionRepository: {
        buscarColaboracionesDeProyectos: async (ids) => {
          consultadosParaColaboraciones = ids;
          return colaboraciones;
        },
      },
    });
  });

  it("si el colectivo no existe, falla con 404", async () => {
    await expect(service.obtenerLineaDeTiempo("zzz")).rejects.toThrow(NotFoundError);
  });

  it("un colectivo sin proyectos tiene la línea de tiempo vacía", async () => {
    const linea = await service.obtenerLineaDeTiempo("c1");

    expect(linea).toEqual({ colectivoId: "c1", colectivoNombre: "Red Solidaria Sur", eventos: [] });
  });

  it("mezcla proyectos, logros y colaboraciones ordenados del más reciente al más antiguo", async () => {
    proyectos = [
      proyecto({
        id: "p1",
        titulo: "Mapa de comedores",
        fechaAlta: "2026-03-01",
        hitos: [{ descripcion: "Relevamiento", porcentajeConcrecion: 30, fecha: "2026-05-10" }],
      }),
      proyecto({ id: "p2", titulo: "Portal de voluntariados", fechaAlta: "2026-04-01" }),
    ];
    colaboraciones = [
      {
        proyecto: "p1",
        perfil: { nombre: "Tester" },
        estado: "Baja",
        fechaRevision: new Date("2026-05-20"),
        fechaBaja: new Date("2026-06-01"),
        origenBaja: "Colectivo",
      },
      { proyecto: "p2", perfil: { nombre: "QA" }, estado: "Aceptada", fechaRevision: new Date("2026-04-15") },
    ];

    const { eventos } = await service.obtenerLineaDeTiempo("c1");

    expect(eventos.map((e) => [e.tipo, e.proyectoTitulo])).toEqual([
      [TipoEvento.COLABORACION_CERRADA, "Mapa de comedores"],
      [TipoEvento.COLABORACION_ACEPTADA, "Mapa de comedores"],
      [TipoEvento.LOGRO, "Mapa de comedores"],
      [TipoEvento.COLABORACION_ACEPTADA, "Portal de voluntariados"],
      [TipoEvento.PROYECTO_CREADO, "Portal de voluntariados"],
      [TipoEvento.PROYECTO_CREADO, "Mapa de comedores"],
    ]);
  });

  it("el logro trae la descripción y el porcentaje; el proyecto creado, la fecha de alta", async () => {
    proyectos = [
      proyecto({
        id: "p1",
        titulo: "Mapa",
        fechaAlta: "2026-03-01",
        hitos: [{ descripcion: "Primera versión", porcentajeConcrecion: 55, fecha: "2026-05-10" }],
      }),
    ];

    const { eventos } = await service.obtenerLineaDeTiempo("c1");

    expect(eventos[0]).toEqual({
      tipo: TipoEvento.LOGRO,
      fecha: new Date("2026-05-10"),
      proyectoId: "p1",
      proyectoTitulo: "Mapa",
      descripcion: "Primera versión",
      porcentajeConcrecion: 55,
    });
    expect(eventos[1]).toEqual({
      tipo: TipoEvento.PROYECTO_CREADO,
      fecha: new Date("2026-03-01"),
      proyectoId: "p1",
      proyectoTitulo: "Mapa",
    });
  });

  it("los hitos dados de baja no aparecen", async () => {
    proyectos = [
      proyecto({
        id: "p1",
        titulo: "Mapa",
        fechaAlta: "2026-03-01",
        hitos: [
          { descripcion: "Borrado", porcentajeConcrecion: 10, fecha: "2026-04-01", eliminado: true },
          { descripcion: "Vigente", porcentajeConcrecion: 20, fecha: "2026-04-02" },
        ],
      }),
    ];

    const { eventos } = await service.obtenerLineaDeTiempo("c1");

    expect(eventos.filter((e) => e.tipo === TipoEvento.LOGRO).map((e) => e.descripcion)).toEqual(["Vigente"]);
  });

  it("una colaboración aceptada que sigue vigente da un solo evento, con el perfil y la fecha de aceptación", async () => {
    proyectos = [proyecto({ id: "p1", titulo: "Mapa", fechaAlta: "2026-03-01" })];
    colaboraciones = [{ proyecto: "p1", perfil: { nombre: "Tester" }, estado: "Aceptada", fechaRevision: new Date("2026-05-20") }];

    const { eventos } = await service.obtenerLineaDeTiempo("c1");

    expect(eventos.filter((e) => e.tipo !== TipoEvento.PROYECTO_CREADO)).toEqual([
      {
        tipo: TipoEvento.COLABORACION_ACEPTADA,
        fecha: new Date("2026-05-20"),
        proyectoId: "p1",
        proyectoTitulo: "Mapa",
        perfilNombre: "Tester",
      },
    ]);
  });

  it("una colaboración dada de baja da dos eventos: cuando se aceptó y cuando se cerró (con quién la cerró)", async () => {
    proyectos = [proyecto({ id: "p1", titulo: "Mapa", fechaAlta: "2026-03-01" })];
    colaboraciones = [
      {
        proyecto: "p1",
        perfil: { nombre: "Tester" },
        estado: "Baja",
        fechaRevision: new Date("2026-05-20"),
        fechaBaja: new Date("2026-06-01"),
        origenBaja: "Persona colaboradora",
      },
    ];

    const { eventos } = await service.obtenerLineaDeTiempo("c1");

    expect(eventos.filter((e) => e.tipo !== TipoEvento.PROYECTO_CREADO)).toEqual([
      {
        tipo: TipoEvento.COLABORACION_CERRADA,
        fecha: new Date("2026-06-01"),
        proyectoId: "p1",
        proyectoTitulo: "Mapa",
        perfilNombre: "Tester",
        origenBaja: "Persona colaboradora",
      },
      {
        tipo: TipoEvento.COLABORACION_ACEPTADA,
        fecha: new Date("2026-05-20"),
        proyectoId: "p1",
        proyectoTitulo: "Mapa",
        perfilNombre: "Tester",
      },
    ]);
  });

  it("NUNCA identifica a la persona colaboradora, sea anónima o no", async () => {
    proyectos = [proyecto({ id: "p1", titulo: "Mapa", fechaAlta: "2026-03-01" })];
    colaboraciones = [
      {
        proyecto: "p1",
        perfil: { nombre: "Tester" },
        estado: "Baja",
        fechaRevision: new Date("2026-05-20"),
        fechaBaja: new Date("2026-06-01"),
        origenBaja: "Colectivo",
        // aunque el repositorio las trajera, no pueden llegar a la respuesta
        personaColaboradora: { id: "u1", nombreFantasia: "Nube" },
        esAnonima: false,
      },
    ];

    const { eventos } = await service.obtenerLineaDeTiempo("c1");

    expect(JSON.stringify(eventos)).not.toMatch(/Nube|u1|personaColaboradora|esAnonima/);
  });

  it("busca las colaboraciones solo de los proyectos del colectivo", async () => {
    proyectos = [proyecto({ id: "p1", titulo: "A", fechaAlta: "2026-03-01" }), proyecto({ id: "p2", titulo: "B", fechaAlta: "2026-03-02" })];

    await service.obtenerLineaDeTiempo("c1");

    expect(consultadosParaColaboraciones).toEqual(["p1", "p2"]);
  });
});

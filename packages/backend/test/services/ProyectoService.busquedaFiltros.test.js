import { ProyectoService } from "../../services/Proyecto.service.js";
import { Proyecto } from "../../domain/Proyecto.js";
import { Perfil, UnidadCompromiso, ModalidadColaboracion } from "../../domain/Perfil.js";
import { Habilidad } from "../../domain/Habilidad.js";
import { PersonaColaboradora } from "../../domain/PersonaColaboradora.js";

// Flujo 1: filtro por varias habilidades y orden por fecha de alta, en la búsqueda de proyectos para una persona.
// Los repositorios son falsos: lo que se prueba es la lógica del service, no Mongo.
const habilidad = (titulo, id) => {
  const h = new Habilidad({ titulo, codigo: Habilidad.codigoDesdeTitulo(titulo) });
  h.id = id;
  return h;
};
const cypress = habilidad("Testing E2E con Cypress", "h-cypress");
const react = habilidad("Desarrollo Web React", "h-react");
const node = habilidad("Desarrollo Backend Node js", "h-node");

function proyectoConPerfil({ id, titulo, fechaAlta, requeridas }) {
  const proyecto = new Proyecto({ titulo, descripcion: "Descripción", colectivo: { id: "c1", nombre: "Colectivo" } });
  proyecto.id = id;
  proyecto.fechaAlta = new Date(fechaAlta);
  const perfil = new Perfil({
    nombre: `Perfil de ${titulo}`,
    descripcion: "Perfil",
    unidadCompromiso: UnidadCompromiso.HORAS_MENSUALES,
    cantidadHoras: 5,
    modalidadesColaboracion: [ModalidadColaboracion.GRATUITA],
    habilidadesRequeridas: requeridas,
    habilidadesOpcionales: [],
    proyecto,
  });
  perfil.id = `perfil-${id}`;
  return perfil;
}

describe("ProyectoService.buscarProyectosParaPersonaColaboradora - filtros del flujo 1", () => {
  let service;

  beforeEach(() => {
    const nube = new PersonaColaboradora({ nombre: "Nube", apellido: "Gómez", nombreFantasia: "Nube", presentacion: "Hola", habilidades: [cypress, react] });
    nube.id = "nube";
    const perfiles = [
      proyectoConPerfil({ id: "p-mapa", titulo: "Mapa", fechaAlta: "2026-11-01", requeridas: [cypress] }),
      proyectoConPerfil({ id: "p-reservas", titulo: "Reservas", fechaAlta: "2026-10-20", requeridas: [react, node] }),
      proyectoConPerfil({ id: "p-portal", titulo: "Portal", fechaAlta: "2026-10-05", requeridas: [cypress] }),
    ];
    service = new ProyectoService(
      {},
      {},
      { buscarPersonaPorId: async () => nube },
      { buscarPerfilesConAlgunaRequerida: async () => perfiles },
      { contarAceptadasPorPerfil: async () => new Map() },
    );
  });

  const ids = (resultado) => resultado.map((r) => r.id);

  it("sin filtros devuelve todos, de los más recientes a los más antiguos", async () => {
    expect(ids(await service.buscarProyectosParaPersonaColaboradora("nube"))).toEqual(["p-mapa", "p-reservas", "p-portal"]);
  });

  it("orden=antiguos invierte el orden por fecha de alta", async () => {
    expect(ids(await service.buscarProyectosParaPersonaColaboradora("nube", { orden: "antiguos" }))).toEqual(["p-portal", "p-reservas", "p-mapa"]);
  });

  it("orden=recientes es igual al orden por defecto", async () => {
    expect(ids(await service.buscarProyectosParaPersonaColaboradora("nube", { orden: "recientes" }))).toEqual(["p-mapa", "p-reservas", "p-portal"]);
  });

  it("con varias habilidades trae los perfiles que piden al menos una de ellas", async () => {
    const resultado = await service.buscarProyectosParaPersonaColaboradora("nube", { habilidades: [cypress.codigo, react.codigo] });
    expect(ids(resultado)).toEqual(["p-mapa", "p-reservas", "p-portal"]);
  });

  it("con una sola habilidad deja afuera los perfiles que no la piden", async () => {
    const resultado = await service.buscarProyectosParaPersonaColaboradora("nube", { habilidades: [react.codigo] });
    expect(ids(resultado)).toEqual(["p-reservas"]);
  });

  it("el parámetro habilidad (uno solo) sigue funcionando y se combina con habilidades", async () => {
    expect(ids(await service.buscarProyectosParaPersonaColaboradora("nube", { habilidad: cypress.codigo }))).toEqual(["p-mapa", "p-portal"]);
    expect(ids(await service.buscarProyectosParaPersonaColaboradora("nube", { habilidad: cypress.codigo, habilidades: [react.codigo] }))).toEqual(["p-mapa", "p-reservas", "p-portal"]);
  });

  it("una habilidad que ningún perfil pide devuelve una lista vacía", async () => {
    expect(await service.buscarProyectosParaPersonaColaboradora("nube", { habilidades: ["no_existe"] })).toEqual([]);
  });

  it("el perfil parcial informa lo que le falta (Desarrollador/a Web, falta Node)", async () => {
    const [reservas] = await service.buscarProyectosParaPersonaColaboradora("nube", { habilidades: [react.codigo] });
    expect(reservas.perfilesCompatibles[0]).toMatchObject({
      coincidencia: "PARCIAL",
      habilidadesFaltantes: [{ codigo: node.codigo }],
    });
  });
});
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { guardarToken } from "../../auth/almacenToken";
import { Roles } from "../../auth/roles";
import { renderizarEn, responderCon } from "../../utilsDeTest";

const REACT = { codigo: "desarrollo_web_react", titulo: "Desarrollo Web React" };
const CYPRESS = { codigo: "testing_e2e_cypress", titulo: "Testing E2E con Cypress" };
const SOAP = { codigo: "uso_de_soap_ui", titulo: "Uso de Soap UI" };

const PROYECTO = {
  id: "pr1",
  titulo: "Mapa de comedores comunitarios",
  descripcion: "Mapa web con los comedores de la red.",
  colectivoNombre: "Red Solidaria Sur",
  estado: "Publicado",
  fechaAlta: "2026-11-01T00:00:00.000Z",
  porcentajeFinalizado: 55,
  busquedaAbierta: true,
  busquedaAbiertaHasta: "2027-03-31T00:00:00.000Z",
  aceptaPostulaciones: true,
  enlaceSistemaEnFuncionamiento: "https://comedores.redsolidariasur.org",
  enlaceCodigoFuente: null,
  perfiles: [
    {
      id: "pf1",
      nombre: "Tester",
      descripcion: "Automatiza pruebas",
      unidadCompromiso: "Horas mensuales",
      cantidadHoras: 5,
      modalidadesColaboracion: ["Gratuita"],
      limiteColaboraciones: 1,
      habilidadesRequeridas: [CYPRESS],
      habilidadesOpcionales: [SOAP],
      ocupantes: [{ anonima: true }],
    },
    {
      id: "pf2",
      nombre: "Desarrollador/a Web",
      descripcion: "Desarrolla el front",
      unidadCompromiso: "Horas semanales",
      cantidadHoras: 10,
      modalidadesColaboracion: ["Gratuita", "Con posibilidad de contratación"],
      limiteColaboraciones: null,
      habilidadesRequeridas: [REACT],
      habilidadesOpcionales: [],
      ocupantes: [{ anonima: false, personaColaboradoraId: "u9", nombre: "Pampa" }],
    },
  ],
  hitos: [
    { id: "h2", descripcion: "Primera versión publicada", porcentajeConcrecion: 55, fecha: "2026-11-08T00:00:00.000Z" },
    { id: "h1", descripcion: "Relevamiento de comedores", porcentajeConcrecion: 30, fecha: "2026-11-03T00:00:00.000Z" },
  ],
};

beforeEach(() => localStorage.clear());

test("muestra el proyecto con su avance, logros y enlaces, sin pedir sesión", async () => {
  const pedidos = responderCon(() => ({ status: 200, data: PROYECTO }));
  renderizarEn("/proyectos/pr1");

  expect(await screen.findByRole("heading", { name: PROYECTO.titulo })).toBeInTheDocument();
  expect(pedidos[0].url).toBe("/proyectos/pr1");
  expect(pedidos[0].headers.Authorization).toBeUndefined();
  expect(screen.getByText(/Colectivo: Red Solidaria Sur/)).toBeInTheDocument();
  expect(screen.getByText(/hasta el 31\/3\/2027/)).toBeInTheDocument();

  expect(screen.getByRole("progressbar", { name: "Concreción del proyecto" })).toHaveAttribute("aria-valuenow", "55");
  // Los logros salen ordenados por fecha aunque el backend los mande al revés
  const primero = screen.getByText(/Relevamiento de comedores/);
  const segundo = screen.getByText(/Primera versión publicada/);
  expect(primero.compareDocumentPosition(segundo) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(primero).toHaveTextContent("30%");
  expect(primero).toHaveTextContent("3/11/2026");
  expect(screen.getByRole("link", { name: "https://comedores.redsolidariasur.org" })).toHaveAttribute("rel", "noopener noreferrer");
  expect(screen.getByText("todavía no hay")).toBeInTheDocument();
});

test("cada perfil muestra cupos y ocupantes; la contribución anónima no dice quién es", async () => {
  responderCon(() => ({ status: 200, data: PROYECTO }));
  renderizarEn("/proyectos/pr1");
  await screen.findByRole("heading", { name: "Tester" });

  const tester = screen.getByRole("heading", { name: "Tester" }).closest("li");
  expect(within(tester).getByText("5 horas mensuales")).toBeInTheDocument();
  expect(within(tester).getByText("0 de 1 cupos disponibles")).toBeInTheDocument();
  expect(within(tester).getByText("Búsqueda cerrada")).toBeInTheDocument();
  expect(within(tester).getByText("Contribución anónima")).toBeInTheDocument();
  expect(within(tester).getByText("Testing E2E con Cypress")).toBeInTheDocument();
  expect(within(tester).getByText("Uso de Soap UI")).toBeInTheDocument();

  const web = screen.getByRole("heading", { name: "Desarrollador/a Web" }).closest("li");
  expect(within(web).getByText("Sin límite de cupos")).toBeInTheDocument();
  expect(within(web).getByText("Búsqueda abierta")).toBeInTheDocument();
  expect(within(web).getByText("Pampa")).toBeInTheDocument();
  expect(within(web).getByText("Gratuita / Con posibilidad de contratación")).toBeInTheDocument();
});

test("solo el colectivo dueño ve el enlace para buscar colaboradoras en cada perfil", async () => {
  guardarToken("abc");
  const dueño = { id: "u9", rol: Roles.COLECTIVO, email: "red@demo.org", colectivoId: "c1" };
  responderCon((config) => (config.url === "/auth/me" ? { status: 200, data: dueño } : { status: 200, data: { ...PROYECTO, colectivoId: "c1" } }));
  renderizarEn("/proyectos/pr1");

  expect(await screen.findByRole("link", { name: "Buscar colaboradoras para Tester" })).toHaveAttribute(
    "href",
    "/proyectos/pr1/perfiles/pf1/colaboradoras",
  );
});

test("otro colectivo no ve el enlace para buscar colaboradoras", async () => {
  guardarToken("abc");
  const otro = { id: "u8", rol: Roles.COLECTIVO, email: "otro@demo.org", colectivoId: "c2" };
  responderCon((config) => (config.url === "/auth/me" ? { status: 200, data: otro } : { status: 200, data: { ...PROYECTO, colectivoId: "c1" } }));
  renderizarEn("/proyectos/pr1");

  await screen.findByRole("heading", { name: "Tester" });
  expect(screen.queryByRole("link", { name: /Buscar colaboradoras/ })).not.toBeInTheDocument();
});

test("un proyecto cerrado y sin perfiles ni logros lo dice", async () => {
  responderCon(() => ({
    status: 200,
    data: { ...PROYECTO, estado: "Cerrado", aceptaPostulaciones: false, busquedaAbierta: false, perfiles: [], hitos: [], porcentajeFinalizado: 0 },
  }));
  renderizarEn("/proyectos/pr1");

  expect(await screen.findByText("El proyecto todavía no definió perfiles.")).toBeInTheDocument();
  expect(screen.getByText("Todavía no se registraron logros.")).toBeInTheDocument();
  expect(screen.queryByText(/Recibe postulaciones/)).not.toBeInTheDocument();
});

test("si el proyecto no existe muestra el mensaje del backend y permite reintentar", async () => {
  let existe = false;
  responderCon(() =>
    existe
      ? { status: 200, data: PROYECTO }
      : { status: 404, data: { status: "fail", message: "El proyecto con ID zz no existe" } },
  );
  renderizarEn("/proyectos/zz");

  expect(await screen.findByRole("alert")).toHaveTextContent("El proyecto con ID zz no existe");
  existe = true;
  userEvent.click(screen.getByRole("button", { name: "Reintentar" }));
  expect(await screen.findByRole("heading", { name: PROYECTO.titulo })).toBeInTheDocument();
});
test("un proyecto publicado con cierre programado avisa cuándo se cierra solo", async () => {
  responderCon(() => ({ status: 200, data: { ...PROYECTO, fechaCierreProgramada: "2026-12-15T23:59:59.000Z" } }));
  renderizarEn("/proyectos/pr1");

  expect(await screen.findByText("Se cierra automáticamente el 15/12/2026.")).toBeInTheDocument();
});

test("un proyecto cerrado no muestra el aviso de cierre automático", async () => {
  responderCon(() => ({ status: 200, data: { ...PROYECTO, estado: "Cerrado", fechaCierreProgramada: null } }));
  renderizarEn("/proyectos/pr1");

  await screen.findByRole("heading", { name: PROYECTO.titulo });
  expect(screen.queryByText(/Se cierra automáticamente/)).not.toBeInTheDocument();
});

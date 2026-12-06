import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { guardarToken } from "../../auth/almacenToken";
import { Roles } from "../../auth/roles";
import { renderizarEn, responderCon } from "../../utilsDeTest";

const CYPRESS = { codigo: "testing_e2e_cypress", titulo: "Testing E2E con Cypress" };
const PERFIL = {
  id: "pf1",
  nombre: "Tester",
  descripcion: "Automatiza pruebas",
  unidadCompromiso: "Horas mensuales",
  cantidadHoras: 5,
  modalidadesColaboracion: ["Gratuita"],
  limiteColaboraciones: 1,
  habilidadesRequeridas: [CYPRESS],
  habilidadesOpcionales: [],
  ocupantes: [],
};
const HITO = { id: "h1", descripcion: "Primer prototipo", porcentajeConcrecion: 40, fecha: "2026-10-05T00:00:00.000Z" };
const proyecto = (extra = {}) => ({
  id: "p1",
  titulo: "Mapa",
  descripcion: "Descripción",
  colectivoNombre: "Red Solidaria Sur",
  colectivoId: "c1",
  estado: "Publicado",
  fechaAlta: "2026-11-01T00:00:00.000Z",
  porcentajeFinalizado: 40,
  aceptaPostulaciones: true,
  perfiles: [PERFIL],
  hitos: [HITO],
  ...extra,
});

const DUEÑO = { id: "u1", rol: Roles.COLECTIVO, email: "red@example.org", colectivoId: "c1" };
const OTRO_COLECTIVO = { id: "u2", rol: Roles.COLECTIVO, email: "otro@example.org", colectivoId: "c2" };

beforeEach(() => {
  localStorage.clear();
});

// `estado` es lo que devuelve GET /proyectos/p1; un DELETE exitoso lo vacía de perfiles e hitos
function backend(usuario, escritura = () => ({ status: 204, data: "" })) {
  let actual = proyecto();
  return {
    pedidos: responderCon((config) => {
      if (config.url === "/auth/me") return usuario ? { status: 200, data: usuario } : { status: 401, data: { message: "x" } };
      if (config.method === "get") return { status: 200, data: actual };
      const respuesta = escritura(config);
      if (respuesta.status < 300) actual = proyecto({ perfiles: [], hitos: [] });
      return respuesta;
    }),
  };
}

test("el colectivo dueño ve agregar perfil, registrar logro y editar/eliminar en cada uno", async () => {
  guardarToken("abc");
  backend(DUEÑO);
  renderizarEn("/proyectos/p1");

  expect(await screen.findByRole("link", { name: "Agregar perfil" })).toHaveAttribute("href", "/proyectos/p1/perfiles/nuevo");
  expect(screen.getByRole("link", { name: "Editar el perfil Tester" })).toHaveAttribute("href", "/proyectos/p1/perfiles/pf1/editar");
  expect(screen.getByRole("button", { name: "Eliminar el perfil Tester" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Registrar un logro" })).toHaveAttribute("href", "/proyectos/p1/hitos/nuevo");
  expect(screen.getByRole("link", { name: /Editar el logro Primer prototipo/ })).toHaveAttribute("href", "/proyectos/p1/hitos/h1/editar");
  expect(screen.getByRole("button", { name: /Eliminar el logro Primer prototipo/ })).toBeInTheDocument();
});

test("otro colectivo y quien no inició sesión no ven ningún botón de gestión", async () => {
  guardarToken("abc");
  backend(OTRO_COLECTIVO);
  renderizarEn("/proyectos/p1");
  await screen.findByText("Tester");
  expect(screen.queryByRole("link", { name: "Agregar perfil" })).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /Eliminar/ })).not.toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "Registrar un logro" })).not.toBeInTheDocument();
});

test("sin sesión tampoco aparecen", async () => {
  backend(null);
  renderizarEn("/proyectos/p1");
  await screen.findByText("Tester");
  expect(screen.queryByRole("link", { name: "Agregar perfil" })).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /Eliminar/ })).not.toBeInTheDocument();
});

test("eliminar un perfil pide confirmación, avisa qué pasa con las postulaciones y recarga el proyecto", async () => {
  guardarToken("abc");
  const { pedidos } = backend(DUEÑO);
  renderizarEn("/proyectos/p1");

  userEvent.click(await screen.findByRole("button", { name: "Eliminar el perfil Tester" }));
  expect(screen.getByRole("alertdialog")).toHaveTextContent(/postulaciones pendientes se rechazan/);
  expect(pedidos.filter((p) => p.method === "delete")).toHaveLength(0);

  userEvent.click(screen.getByRole("button", { name: "Sí, eliminar" }));

  expect(await screen.findByText("El proyecto todavía no definió perfiles.")).toBeInTheDocument();
  const [borrado] = pedidos.filter((p) => p.method === "delete");
  expect(borrado.url).toBe("/proyectos/p1/perfiles/pf1");
});

test("cancelar la confirmación no elimina nada", async () => {
  guardarToken("abc");
  const { pedidos } = backend(DUEÑO);
  renderizarEn("/proyectos/p1");

  userEvent.click(await screen.findByRole("button", { name: "Eliminar el perfil Tester" }));
  userEvent.click(screen.getByRole("button", { name: "Cancelar" }));

  expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  expect(pedidos.filter((p) => p.method === "delete")).toHaveLength(0);
  expect(screen.getByText("Tester")).toBeInTheDocument();
});

test("si el backend rechaza la eliminación del perfil, muestra su mensaje y el perfil sigue", async () => {
  guardarToken("abc");
  backend(DUEÑO, () => ({ status: 409, data: { status: 409, message: "No se puede eliminar un perfil de un proyecto cerrado" } }));
  renderizarEn("/proyectos/p1");

  userEvent.click(await screen.findByRole("button", { name: "Eliminar el perfil Tester" }));
  userEvent.click(screen.getByRole("button", { name: "Sí, eliminar" }));

  expect(await screen.findByText("No se puede eliminar un perfil de un proyecto cerrado")).toBeInTheDocument();
  expect(screen.getByText("Tester")).toBeInTheDocument();
});

test("eliminar un logro pide confirmación y recarga el proyecto", async () => {
  guardarToken("abc");
  const { pedidos } = backend(DUEÑO);
  renderizarEn("/proyectos/p1");

  userEvent.click(await screen.findByRole("button", { name: /Eliminar el logro Primer prototipo/ }));
  expect(screen.getByRole("alertdialog")).toHaveTextContent(/avance del proyecto se vuelve a calcular/);
  userEvent.click(screen.getByRole("button", { name: "Sí, eliminar" }));

  expect(await screen.findByText("Todavía no se registraron logros.")).toBeInTheDocument();
  const [borrado] = pedidos.filter((p) => p.method === "delete");
  expect(borrado.url).toBe("/proyectos/p1/hitos/h1");
});

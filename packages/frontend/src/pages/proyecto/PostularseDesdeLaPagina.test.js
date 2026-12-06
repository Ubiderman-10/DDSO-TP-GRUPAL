import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { guardarToken } from "../../auth/almacenToken";
import { Roles } from "../../auth/roles";
import { renderizarEn, responderCon } from "../../utilsDeTest";

const PERSONA = { id: "u1", rol: Roles.PERSONA_COLABORADORA, email: "nube@demo.org" };
const COLECTIVO = { id: "u2", rol: Roles.COLECTIVO, email: "red@demo.org", colectivoId: "c1" };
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
const proyecto = (extra = {}, perfil = {}) => ({
  id: "p1",
  titulo: "Mapa",
  descripcion: "Descripción",
  colectivoNombre: "Red Solidaria Sur",
  colectivoId: "c1",
  estado: "Publicado",
  fechaAlta: "2026-11-01T00:00:00.000Z",
  porcentajeFinalizado: 0,
  aceptaPostulaciones: true,
  perfiles: [{ ...PERFIL, ...perfil }],
  hitos: [],
  ...extra,
});

beforeEach(() => localStorage.clear());

function backend({ usuario, datos = proyecto(), postular } = {}) {
  return responderCon((config) => {
    if (config.url === "/auth/me") return usuario ? { status: 200, data: usuario } : { status: 401, data: { message: "x" } };
    if (config.method === "get") return { status: 200, data: datos };
    return postular ? postular(config) : { status: 201, data: { id: "post-1", estado: "Pendiente" } };
  });
}

test("la persona colaboradora se postula desde el perfil, de forma anónima, y ve la confirmación", async () => {
  guardarToken("abc");
  const pedidos = backend({ usuario: PERSONA });
  renderizarEn("/proyectos/p1");

  userEvent.click(await screen.findByRole("button", { name: "Postularme a Tester" }));
  userEvent.click(screen.getByLabelText(/Quiero que mi contribución sea anónima/));
  userEvent.click(screen.getByRole("button", { name: "Enviar postulación" }));

  expect(await screen.findByText(/Tu postulación fue enviada/)).toBeInTheDocument();
  const [post] = pedidos.filter((p) => p.method === "post");
  expect(post.url).toBe("/proyectos/p1/perfiles/pf1/postulaciones");
  expect(JSON.parse(post.data)).toEqual({ esAnonima: true });
});

test("si el backend rechaza la postulación (por ejemplo, sin ninguna habilidad requerida), muestra su mensaje", async () => {
  guardarToken("abc");
  backend({
    usuario: PERSONA,
    postular: () => ({ status: 422, data: { status: 422, message: "No tenés ninguna de las habilidades requeridas del perfil" } }),
  });
  renderizarEn("/proyectos/p1");

  userEvent.click(await screen.findByRole("button", { name: "Postularme a Tester" }));
  userEvent.click(screen.getByRole("button", { name: "Enviar postulación" }));

  expect(await screen.findByText("No tenés ninguna de las habilidades requeridas del perfil")).toBeInTheDocument();
  expect(screen.queryByText(/Tu postulación fue enviada/)).not.toBeInTheDocument();
});

test("sin sesión se invita a iniciar sesión en vez de mostrar el botón", async () => {
  backend({ usuario: null });
  renderizarEn("/proyectos/p1");

  expect(await screen.findByRole("link", { name: /Iniciá sesión como colaboradora para postularte/ })).toHaveAttribute(
    "href",
    "/login",
  );
  expect(screen.queryByRole("button", { name: "Postularme a Tester" })).not.toBeInTheDocument();
});

test("un colectivo no ve el botón de postularse, ni siquiera el dueño", async () => {
  guardarToken("abc");
  backend({ usuario: COLECTIVO });
  renderizarEn("/proyectos/p1");

  await screen.findByRole("link", { name: "Agregar perfil" });
  expect(screen.queryByRole("button", { name: "Postularme a Tester" })).not.toBeInTheDocument();
});

test("no se ofrece postularse si el proyecto no recibe postulaciones", async () => {
  guardarToken("abc");
  backend({ usuario: PERSONA, datos: proyecto({ aceptaPostulaciones: false }) });
  renderizarEn("/proyectos/p1");

  await screen.findByText("Búsqueda cerrada");
  expect(screen.queryByRole("button", { name: "Postularme a Tester" })).not.toBeInTheDocument();
});

test("no se ofrece postularse a un perfil con todos los cupos ocupados", async () => {
  guardarToken("abc");
  backend({
    usuario: PERSONA,
    datos: proyecto({}, { ocupantes: [{ personaColaboradoraId: "x", nombre: "Pampa", anonima: false }] }),
  });
  renderizarEn("/proyectos/p1");

  await screen.findByText("Búsqueda cerrada");
  expect(screen.queryByRole("button", { name: "Postularme a Tester" })).not.toBeInTheDocument();
});

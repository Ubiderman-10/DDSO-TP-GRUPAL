import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { guardarToken } from "../../auth/almacenToken";
import { Roles } from "../../auth/roles";
import { renderizarEn, responderCon } from "../../utilsDeTest";

const COLECTIVO = { id: "u1", rol: Roles.COLECTIVO, email: "red@example.org", colectivoId: "c1" };
const PROYECTOS = [
  { _id: "p1", titulo: "Mapa de comedores", estado: "Publicado", busquedaAbierta: true, busquedaAbiertaHasta: "2027-03-31T00:00:00.000Z", fechaAlta: "2026-11-01T00:00:00.000Z" },
  { id: "p2", titulo: "Huerta digital", estado: "Cerrado", busquedaAbierta: false, fechaAlta: "2026-09-01T00:00:00.000Z" },
  { id: "p3", titulo: "Borrado", estado: "Publicado", eliminado: true, fechaAlta: "2026-10-01T00:00:00.000Z" },
];

beforeEach(() => {
  localStorage.clear();
  guardarToken("abc");
});

function backend(escritura = () => ({ status: 200, data: {} })) {
  return responderCon((config) => {
    if (config.url === "/auth/me") return { status: 200, data: COLECTIVO };
    if (config.url === "/colectivos/c1") return { status: 200, data: { proyectos: PROYECTOS } };
    return escritura(config);
  });
}

test("lista los proyectos del colectivo sin los dados de baja y acepta _id o id", async () => {
  backend();
  renderizarEn("/mis-proyectos");

  expect(await screen.findByRole("heading", { name: "Mapa de comedores" })).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Huerta digital" })).toBeInTheDocument();
  expect(screen.queryByText("Borrado")).not.toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Editar Mapa de comedores" })).toHaveAttribute("href", "/proyectos/p1/editar");
  // un proyecto cerrado no se puede cerrar de nuevo
  expect(screen.queryByRole("button", { name: "Cerrar Huerta digital" })).not.toBeInTheDocument();
});

test("cerrar pide confirmación y, si se cancela, no manda nada", async () => {
  const pedidos = backend();
  renderizarEn("/mis-proyectos");
  userEvent.click(await screen.findByRole("button", { name: "Cerrar Mapa de comedores" }));

  expect(screen.getByText(/No se puede volver a abrir/)).toBeInTheDocument();
  userEvent.click(screen.getByRole("button", { name: "Cancelar" }));

  expect(screen.queryByText(/No se puede volver a abrir/)).not.toBeInTheDocument();
  expect(pedidos.filter((p) => p.method !== "get")).toHaveLength(0);
});

test("confirmar el cierre llama al backend y recarga la lista", async () => {
  const pedidos = backend();
  renderizarEn("/mis-proyectos");
  userEvent.click(await screen.findByRole("button", { name: "Cerrar Mapa de comedores" }));
  userEvent.click(screen.getByRole("button", { name: "Sí, cerrar proyecto" }));

  expect(await screen.findByText("Cerraste el proyecto.")).toBeInTheDocument();
  const [escritura] = pedidos.filter((p) => p.method !== "get");
  expect(escritura.method).toBe("patch");
  expect(escritura.url).toBe("/proyectos/p1/cerrarProyecto");
});

test("si el backend rechaza eliminar muestra su mensaje", async () => {
  backend(() => ({ status: 403, data: { status: "fail", message: "El proyecto no pertenece a tu colectivo" } }));
  renderizarEn("/mis-proyectos");
  userEvent.click(await screen.findByRole("button", { name: "Eliminar Huerta digital" }));
  userEvent.click(screen.getByRole("button", { name: "Sí, eliminar proyecto" }));

  expect(await screen.findByRole("alert")).toHaveTextContent("no pertenece a tu colectivo");
});

test("sin proyectos lo dice, y una persona colaboradora no accede", async () => {
  responderCon((config) =>
    config.url === "/auth/me"
      ? { status: 200, data: COLECTIVO }
      : { status: 200, data: { proyectos: [] } },
  );
  renderizarEn("/mis-proyectos");
  expect(await screen.findByText("Todavía no creaste ningún proyecto.")).toBeInTheDocument();
});

test("una persona colaboradora no ve esta sección", async () => {
  responderCon(() => ({ status: 200, data: { id: "u2", rol: Roles.PERSONA_COLABORADORA, email: "a@b.c" } }));
  renderizarEn("/mis-proyectos");
  expect(await screen.findByRole("alert")).toHaveTextContent("no está disponible para tu tipo de cuenta");
});
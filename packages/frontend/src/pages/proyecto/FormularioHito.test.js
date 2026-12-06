import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { guardarToken } from "../../auth/almacenToken";
import { Roles } from "../../auth/roles";
import { renderizarEn, responderCon } from "../../utilsDeTest";

const COLECTIVO = { id: "u1", rol: Roles.COLECTIVO, email: "red@example.org", colectivoId: "c1" };
const HITO = { id: "h1", descripcion: "Primer prototipo", porcentajeConcrecion: 40, fecha: "2026-10-05T00:00:00.000Z" };
const PROYECTO = {
  id: "p1",
  titulo: "Mapa",
  descripcion: "Descripción",
  colectivoNombre: "Red Solidaria Sur",
  colectivoId: "c1",
  estado: "Publicado",
  fechaAlta: "2026-11-01T00:00:00.000Z",
  porcentajeFinalizado: 40,
  aceptaPostulaciones: false,
  perfiles: [],
  hitos: [HITO],
};

beforeEach(() => {
  localStorage.clear();
  guardarToken("abc");
});

const escrituras = (pedidos) => pedidos.filter((p) => p.method !== "get");

function backend(escritura = () => ({ status: 201, data: HITO })) {
  return responderCon((config) => {
    if (config.url === "/auth/me") return { status: 200, data: COLECTIVO };
    if (config.method === "get") return { status: 200, data: PROYECTO };
    return escritura(config);
  });
}

test("crear: valida descripción y porcentaje antes de llamar al backend", async () => {
  const pedidos = backend();
  renderizarEn("/proyectos/p1/hitos/nuevo");
  await screen.findByLabelText("Descripción del logro");

  userEvent.type(screen.getByLabelText("Porcentaje de concreción del proyecto"), "150");
  userEvent.click(screen.getByRole("button", { name: "Registrar logro" }));

  const alertas = (await screen.findAllByRole("alert")).map((a) => a.textContent);
  expect(alertas).toEqual(
    expect.arrayContaining(["Ingresá una descripción del logro.", "Ingresá un número entero entre 0 y 100."]),
  );
  expect(escrituras(pedidos)).toHaveLength(0);
});

test("crear manda descripción, porcentaje numérico y fecha, y vuelve al proyecto", async () => {
  const pedidos = backend();
  renderizarEn("/proyectos/p1/hitos/nuevo");
  await screen.findByLabelText("Descripción del logro");

  userEvent.type(screen.getByLabelText("Descripción del logro"), "  Mapa publicado  ");
  userEvent.type(screen.getByLabelText("Porcentaje de concreción del proyecto"), "60");
  userEvent.click(screen.getByRole("button", { name: "Registrar logro" }));

  expect(await screen.findByRole("link", { name: "Volver a los proyectos" })).toBeInTheDocument();
  const [post] = escrituras(pedidos);
  expect(post.method).toBe("post");
  expect(post.url).toBe("/proyectos/p1/hitos");
  const cuerpo = JSON.parse(post.data);
  expect(cuerpo).toEqual({ descripcion: "Mapa publicado", porcentajeConcrecion: 60, fecha: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/) });
});

test("editar carga el logro, manda un PATCH y muestra el error del backend si lo rechaza", async () => {
  const pedidos = backend(() => ({
    status: 409,
    data: { status: 409, message: "No se puede modificar un hito de un proyecto cerrado" },
  }));
  renderizarEn("/proyectos/p1/hitos/h1/editar");
  await screen.findByRole("heading", { name: "Editar logro" });

  expect(await screen.findByLabelText("Descripción del logro")).toHaveValue("Primer prototipo");
  expect(screen.getByLabelText("Porcentaje de concreción del proyecto")).toHaveValue(40);
  expect(screen.getByLabelText("Fecha")).toHaveValue("2026-10-05");

  userEvent.click(screen.getByRole("button", { name: "Guardar cambios" }));

  expect(await screen.findByText("No se puede modificar un hito de un proyecto cerrado")).toBeInTheDocument();
  const [patch] = escrituras(pedidos);
  expect(patch.method).toBe("patch");
  expect(patch.url).toBe("/proyectos/p1/hitos/h1");
  expect(JSON.parse(patch.data)).toEqual({ descripcion: "Primer prototipo", porcentajeConcrecion: 40, fecha: "2026-10-05" });
});

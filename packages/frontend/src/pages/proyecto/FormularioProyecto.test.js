import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { guardarToken } from "../../auth/almacenToken";
import { Roles } from "../../auth/roles";
import { renderizarEn, responderCon } from "../../utilsDeTest";

const COLECTIVO = { id: "u1", rol: Roles.COLECTIVO, email: "red@example.org", colectivoId: "c1" };
const PROYECTO = {
  id: "p1",
  titulo: "Mapa",
  descripcion: "Descripción",
  enlaceSistemaEnFuncionamiento: "https://mapa.org",
  enlaceCodigoFuente: null,
  busquedaAbierta: true,
  busquedaAbiertaHasta: "2099-03-31T00:00:00.000Z",
  perfiles: [],
  hitos: [],
};

beforeEach(() => {
  localStorage.clear();
  guardarToken("abc");
});

const escrituras = (pedidos) => pedidos.filter((p) => p.method !== "get");

function backend(escritura = () => ({ status: 201, data: { ...PROYECTO, id: "n1" } })) {
  return responderCon((config) => {
    if (config.url === "/auth/me") return { status: 200, data: COLECTIVO };
    if (config.method === "get") return { status: 200, data: PROYECTO };
    return escritura(config);
  });
}

test("crear: valida título, descripción y enlaces antes de llamar al backend", async () => {
  const pedidos = backend();
  renderizarEn("/proyectos/nuevo");
  await screen.findByRole("heading", { name: "Nuevo proyecto" });

  userEvent.type(screen.getByLabelText("Enlace al repositorio público (opcional)"), "github.com/x");
  userEvent.click(screen.getByRole("button", { name: "Crear proyecto" }));

  const alertas = (await screen.findAllByRole("alert")).map((a) => a.textContent);
  expect(alertas).toEqual(
    expect.arrayContaining(["Ingresá un título.", "Ingresá una descripción.", expect.stringContaining("http://")]),
  );
  expect(escrituras(pedidos)).toHaveLength(0);
});

test("la fecha límite sólo aparece con la búsqueda abierta y no puede ser anterior a hoy", async () => {
  const pedidos = backend();
  renderizarEn("/proyectos/nuevo");
  await screen.findByRole("heading", { name: "Nuevo proyecto" });

  expect(screen.queryByLabelText(/Fecha límite/)).not.toBeInTheDocument();
  userEvent.type(screen.getByLabelText("Título"), "T");
  userEvent.type(screen.getByLabelText("Descripción"), "D");
  userEvent.click(screen.getByLabelText(/Buscar colaboraciones/));
  userEvent.type(screen.getByLabelText(/Fecha límite/), "2020-01-01");
  userEvent.click(screen.getByRole("button", { name: "Crear proyecto" }));

  expect(await screen.findByText("La fecha límite no puede ser anterior a hoy.")).toBeInTheDocument();
  expect(escrituras(pedidos)).toHaveLength(0);
});

test("crear manda sólo lo cargado (sin enlaces vacíos) y va a la página del proyecto", async () => {
  const pedidos = backend();
  renderizarEn("/proyectos/nuevo");
  await screen.findByRole("heading", { name: "Nuevo proyecto" });

  userEvent.type(screen.getByLabelText("Título"), "  Nuevo  ");
  userEvent.type(screen.getByLabelText("Descripción"), "Algo");
  userEvent.click(screen.getByRole("button", { name: "Crear proyecto" }));

  expect(await screen.findByRole("link", { name: "Volver a los proyectos" })).toBeInTheDocument();
  const [post] = escrituras(pedidos);
  expect(post.method).toBe("post");
  expect(post.url).toBe("/proyectos");
  expect(JSON.parse(post.data)).toEqual({ titulo: "Nuevo", descripcion: "Algo", busquedaAbierta: false });
});

test("si el backend rechaza, muestra su mensaje y no navega", async () => {
  backend(() => ({ status: 422, data: { status: "fail", message: "El enlace debe ser una URL http o https válida" } }));
  renderizarEn("/proyectos/nuevo");
  await screen.findByRole("heading", { name: "Nuevo proyecto" });

  userEvent.type(screen.getByLabelText("Título"), "T");
  userEvent.type(screen.getByLabelText("Descripción"), "D");
  userEvent.click(screen.getByRole("button", { name: "Crear proyecto" }));

  expect(await screen.findByRole("alert")).toHaveTextContent("URL http o https válida");
  expect(screen.getByRole("heading", { name: "Nuevo proyecto" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Crear proyecto" })).toBeEnabled();
});

test("editar carga los datos y manda PATCH; una fecha vacía con la búsqueda abierta se manda como null", async () => {
  const pedidos = backend(() => ({ status: 200, data: PROYECTO }));
  renderizarEn("/proyectos/p1/editar");
  await screen.findByRole("heading", { name: "Editar proyecto" });

  expect(screen.getByLabelText("Título")).toHaveValue("Mapa");
  expect(screen.getByLabelText(/Fecha límite/)).toHaveValue("2099-03-31");
  userEvent.clear(screen.getByLabelText(/Fecha límite/));
  userEvent.click(screen.getByRole("button", { name: "Guardar cambios" }));

  await screen.findByRole("link", { name: "Volver a los proyectos" });
  const [patch] = escrituras(pedidos);
  expect(patch.method).toBe("patch");
  expect(patch.url).toBe("/proyectos/p1");
  // El enlace que no se tocó no viaja; la fecha vaciada viaja como null
  expect(JSON.parse(patch.data)).toEqual({
    titulo: "Mapa",
    descripcion: "Descripción",
    busquedaAbierta: true,
    busquedaAbiertaHasta: null,
  });
});

test("editar: vaciar un enlace ya cargado lo manda como null para borrarlo", async () => {
  const pedidos = backend(() => ({ status: 200, data: PROYECTO }));
  renderizarEn("/proyectos/p1/editar");
  await screen.findByRole("heading", { name: "Editar proyecto" });

  userEvent.clear(screen.getByLabelText("Enlace al sistema en funcionamiento (opcional)"));
  userEvent.click(screen.getByRole("button", { name: "Guardar cambios" }));

  await screen.findByRole("link", { name: "Volver a los proyectos" });
  expect(JSON.parse(escrituras(pedidos)[0].data)).toMatchObject({ enlaceSistemaEnFuncionamiento: null });
});

test("editar un proyecto con la fecha límite vencida no obliga a cambiarla", async () => {
  const pedidos = responderCon((config) => {
    if (config.url === "/auth/me") return { status: 200, data: COLECTIVO };
    if (config.method === "get") return { status: 200, data: { ...PROYECTO, busquedaAbiertaHasta: "2020-01-01T00:00:00.000Z" } };
    return { status: 200, data: PROYECTO };
  });
  renderizarEn("/proyectos/p1/editar");
  await screen.findByRole("heading", { name: "Editar proyecto" });

  userEvent.type(screen.getByLabelText("Título"), " 2");
  userEvent.click(screen.getByRole("button", { name: "Guardar cambios" }));

  await screen.findByRole("link", { name: "Volver a los proyectos" });
  const cuerpo = JSON.parse(escrituras(pedidos)[0].data);
  expect(cuerpo.titulo).toBe("Mapa 2");
  expect(cuerpo).not.toHaveProperty("busquedaAbiertaHasta");
});
test("el cierre automático no puede ser anterior a hoy y no se manda si no se carga", async () => {
  const pedidos = backend();
  renderizarEn("/proyectos/nuevo");
  await screen.findByRole("heading", { name: "Nuevo proyecto" });

  userEvent.type(screen.getByLabelText("Título"), "T");
  userEvent.type(screen.getByLabelText("Descripción"), "D");
  userEvent.type(screen.getByLabelText(/Fecha de cierre automático/), "2020-01-01");
  userEvent.click(screen.getByRole("button", { name: "Crear proyecto" }));

  expect(await screen.findByText("La fecha de cierre no puede ser anterior a hoy.")).toBeInTheDocument();
  expect(escrituras(pedidos)).toHaveLength(0);
});

test("crear con cierre automático manda la fecha al final del día elegido", async () => {
  const pedidos = backend();
  renderizarEn("/proyectos/nuevo");
  await screen.findByRole("heading", { name: "Nuevo proyecto" });

  userEvent.type(screen.getByLabelText("Título"), "T");
  userEvent.type(screen.getByLabelText("Descripción"), "D");
  userEvent.type(screen.getByLabelText(/Fecha de cierre automático/), "2099-06-30");
  userEvent.click(screen.getByRole("button", { name: "Crear proyecto" }));

  await screen.findByRole("link", { name: "Volver a los proyectos" });
  const [post] = escrituras(pedidos);
  expect(JSON.parse(post.data).fechaCierreProgramada).toBe("2099-06-30T23:59:59.000Z");
});

test("editar: carga el cierre programado y vaciarlo lo manda como null", async () => {
  const pedidos = responderCon((config) => {
    if (config.url === "/auth/me") return { status: 200, data: COLECTIVO };
    if (config.method === "get") return { status: 200, data: { ...PROYECTO, estado: "Publicado", fechaCierreProgramada: "2099-06-30T23:59:59.000Z" } };
    return { status: 200, data: PROYECTO };
  });
  renderizarEn("/proyectos/p1/editar");

  const campo = await screen.findByLabelText(/Fecha de cierre automático/);
  await waitFor(() => expect(campo).toHaveValue("2099-06-30"));
  userEvent.clear(campo);
  userEvent.click(screen.getByRole("button", { name: "Guardar cambios" }));

  await screen.findByRole("link", { name: "Volver a los proyectos" });
  const [patch] = escrituras(pedidos);
  expect(patch.method).toBe("patch");
  expect(JSON.parse(patch.data).fechaCierreProgramada).toBeNull();
});

test("editar un proyecto cerrado no muestra el campo de cierre automático", async () => {
  responderCon((config) => {
    if (config.url === "/auth/me") return { status: 200, data: COLECTIVO };
    return { status: 200, data: { ...PROYECTO, estado: "Cerrado", fechaCierreProgramada: null } };
  });
  renderizarEn("/proyectos/p1/editar");

  await screen.findByRole("heading", { name: "Editar proyecto" });
  await screen.findByDisplayValue("Mapa");
  expect(screen.queryByLabelText(/Fecha de cierre automático/)).not.toBeInTheDocument();
});

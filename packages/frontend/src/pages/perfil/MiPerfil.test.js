import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { guardarToken } from "../../auth/almacenToken";
import { Roles } from "../../auth/roles";
import { renderizarEn, responderCon } from "../../utilsDeTest";

const USUARIO = { id: "u1", rol: Roles.PERSONA_COLABORADORA, email: "ana@example.org" };
const JEST = { codigo: "testing_unitario_con_jest", titulo: "Testing Unitario con Jest", descripcion: "Tests con Jest" };
const REACT = { codigo: "desarrollo_web_react", titulo: "Desarrollo Web React" };
const PERFIL = {
  id: "p1",
  nombreFantasia: "Ana Dev",
  nombre: "Ana",
  apellido: "",
  pronombres: ["ella", "elle"],
  presentacion: "Hola",
  aceptaMensajeriaInterna: true,
  cuentas: [{ tipo: "GitHub", nombreUsuario: "anadev" }],
  mediosDeContacto: [{ tipo: "Email", valor: "ana@example.org" }],
  habilidades: [JEST],
};

const BASE = "/personas-colaboradoras/me";

// Responde lo que corresponde a cada pantalla; `escritura` decide el resultado de los cambios
function backend(escritura = () => ({ status: 200, data: PERFIL })) {
  return responderCon((config) => {
    if (config.url === "/auth/me") return { status: 200, data: USUARIO };
    if (config.url === "/habilidades") return { status: 200, data: [JEST, REACT] };
    if (config.method === "get") return { status: 200, data: PERFIL };
    return escritura(config);
  });
}

const escrituras = (pedidos) => pedidos.filter((p) => p.method !== "get");
const cuerpoDe = (pedido) => JSON.parse(pedido.data);

async function abrirPerfil() {
  guardarToken("abc");
  renderizarEn("/mi-perfil");
  await screen.findByRole("button", { name: "Guardar datos" });
}

beforeEach(() => localStorage.clear());

test("muestra el perfil cargado y ofrece sólo las habilidades que no tiene", async () => {
  backend();
  await abrirPerfil();

  expect(screen.getByLabelText("Nombre de fantasía")).toHaveValue("Ana Dev");
  expect(screen.getByLabelText("Pronombres (opcional)")).toHaveValue("ella, elle");
  expect(screen.getByLabelText("Usuario de la cuenta 1")).toHaveValue("anadev");
  expect(screen.getByLabelText("Dato de contacto 1")).toHaveValue("ana@example.org");
  expect(screen.getByText("Testing Unitario con Jest")).toBeInTheDocument();

  const opciones = within(screen.getByLabelText("Agregar una habilidad")).getAllByRole("option");
  expect(opciones.map((o) => o.textContent)).toEqual(["Elegí una habilidad", "Desarrollo Web React"]);
});

test("guardar datos manda los campos vaciados como texto vacío y confirma", async () => {
  const pedidos = backend();
  await abrirPerfil();

  userEvent.clear(screen.getByLabelText("Nombre"));
  userEvent.clear(screen.getByLabelText("Presentación (opcional)"));
  userEvent.click(screen.getByRole("button", { name: "Guardar datos" }));

  expect(await screen.findByText("Guardamos tus datos.")).toBeInTheDocument();
  const [patch] = escrituras(pedidos);
  expect(patch.method).toBe("patch");
  expect(patch.url).toBe(BASE);
  expect(cuerpoDe(patch)).toEqual({
    nombreFantasia: "Ana Dev",
    nombre: "",
    apellido: "",
    pronombres: ["ella", "elle"],
    presentacion: "",
    aceptaMensajeriaInterna: true,
  });
});

test("si el backend rechaza los datos muestra su mensaje", async () => {
  backend(() => ({ status: 400, data: { status: "fail", message: "La persona colaboradora debe tener un nombre" } }));
  await abrirPerfil();

  userEvent.clear(screen.getByLabelText("Nombre de fantasía"));
  userEvent.click(screen.getByRole("button", { name: "Guardar datos" }));

  expect(await screen.findByRole("alert")).toHaveTextContent("debe tener un nombre");
  expect(screen.queryByText("Guardamos tus datos.")).not.toBeInTheDocument();
});

test("guardar cuentas manda la lista completa sin las filas vacías", async () => {
  const pedidos = backend();
  await abrirPerfil();

  userEvent.click(screen.getByRole("button", { name: "Agregar cuenta" }));
  userEvent.click(screen.getByRole("button", { name: "Agregar cuenta" }));
  userEvent.selectOptions(screen.getByLabelText("Tipo de cuenta 2"), "GitLab");
  userEvent.type(screen.getByLabelText("Usuario de la cuenta 2"), "ana-lab");
  userEvent.click(screen.getByRole("button", { name: "Guardar cuentas" }));

  expect(await screen.findByText("Guardamos tus cuentas.")).toBeInTheDocument();
  const [put] = escrituras(pedidos);
  expect(put.url).toBe(`${BASE}/cuentas`);
  expect(cuerpoDe(put)).toEqual({
    cuentas: [
      { tipo: "GitHub", nombreUsuario: "anadev" },
      { tipo: "GitLab", nombreUsuario: "ana-lab" },
    ],
  });
  expect(screen.queryByLabelText("Usuario de la cuenta 3")).not.toBeInTheDocument();
});

test("quitar el último medio de contacto manda la lista vacía", async () => {
  const pedidos = backend();
  await abrirPerfil();

  userEvent.click(screen.getByRole("button", { name: "Quitar medio de contacto 1" }));
  userEvent.click(screen.getByRole("button", { name: "Guardar medios de contacto" }));

  expect(await screen.findByText("Guardamos tus medios de contacto.")).toBeInTheDocument();
  const [put] = escrituras(pedidos);
  expect(put.url).toBe(`${BASE}/medios-de-contacto`);
  expect(cuerpoDe(put)).toEqual({ mediosDeContacto: [] });
});

test("agregar una habilidad la suma a la lista con lo que devuelve el backend", async () => {
  const pedidos = backend(() => ({ status: 201, data: { ...PERFIL, habilidades: [JEST, REACT] } }));
  await abrirPerfil();

  expect(screen.getByRole("button", { name: "Agregar" })).toBeDisabled();
  userEvent.selectOptions(screen.getByLabelText("Agregar una habilidad"), REACT.codigo);
  userEvent.click(screen.getByRole("button", { name: "Agregar" }));

  expect(await screen.findByText("Agregaste Desarrollo Web React.")).toBeInTheDocument();
  expect(cuerpoDe(escrituras(pedidos)[0])).toEqual({ habilidadCodigo: REACT.codigo });
  expect(screen.getByRole("button", { name: "Quitar Desarrollo Web React" })).toBeInTheDocument();
  expect(screen.getByLabelText("Agregar una habilidad")).toHaveValue("");
});

test("quitar una habilidad la saca de la lista y vuelve a ofrecerla", async () => {
  const pedidos = backend(() => ({ status: 200, data: { ...PERFIL, habilidades: [] } }));
  await abrirPerfil();

  userEvent.click(screen.getByRole("button", { name: "Quitar Testing Unitario con Jest" }));

  expect(await screen.findByText("Quitaste Testing Unitario con Jest.")).toBeInTheDocument();
  const [borrado] = escrituras(pedidos);
  expect(borrado.method).toBe("delete");
  expect(borrado.url).toBe(`${BASE}/habilidades/${JEST.codigo}`);
  expect(screen.getByText(/Todavía no cargaste habilidades/)).toBeInTheDocument();
  expect(within(screen.getByLabelText("Agregar una habilidad")).getByRole("option", { name: JEST.titulo })).toBeInTheDocument();
});

test("guardar una sección no pisa lo que se está editando en otra", async () => {
  backend();
  await abrirPerfil();

  userEvent.type(screen.getByLabelText("Usuario de la cuenta 1"), "-editado");
  userEvent.click(screen.getByRole("button", { name: "Guardar datos" }));

  await screen.findByText("Guardamos tus datos.");
  expect(screen.getByLabelText("Usuario de la cuenta 1")).toHaveValue("anadev-editado");
});

test("si falla la carga permite reintentar", async () => {
  guardarToken("abc");
  let fallar = true;
  responderCon((config) => {
    if (config.url === "/auth/me") return { status: 200, data: USUARIO };
    if (fallar) return { status: 500, data: { status: "error", message: "Error interno del servidor" } };
    return { status: 200, data: config.url === "/habilidades" ? [] : PERFIL };
  });
  renderizarEn("/mi-perfil");

  expect(await screen.findByRole("alert")).toHaveTextContent("Error interno del servidor");
  fallar = false;
  userEvent.click(screen.getByRole("button", { name: "Reintentar" }));

  expect(await screen.findByRole("button", { name: "Guardar datos" })).toBeInTheDocument();
});

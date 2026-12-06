import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { guardarToken, leerToken } from "../../auth/almacenToken";
import { Roles } from "../../auth/roles";
import { renderizarEn, responderCon } from "../../utilsDeTest";

const SESION_PERSONA = {
  token: "abc",
  usuario: { id: "u1", rol: Roles.PERSONA_COLABORADORA, email: "nueva@example.org" },
};
const SESION_COLECTIVO = {
  token: "abc",
  usuario: { id: "u2", rol: Roles.COLECTIVO, email: "nuevo@example.org" },
};

const PERFIL_NUEVO = {
  nombreFantasia: "Ana Dev",
  pronombres: [],
  aceptaMensajeriaInterna: true,
  cuentas: [],
  mediosDeContacto: [],
  habilidades: [],
};

const escribir = (etiqueta, texto) => userEvent.type(screen.getByLabelText(etiqueta), texto);

async function completarCredenciales(password = "clave-segura", repetir = password) {
  userEvent.type(await screen.findByLabelText("Email"), "nueva@example.org");
  escribir("Contraseña", password);
  escribir("Repetir contraseña", repetir);
}

const crearCuenta = () => userEvent.click(screen.getByRole("button", { name: "Crear cuenta" }));
const cuerpoDe = (pedido) => JSON.parse(pedido.data);

beforeEach(() => localStorage.clear());

test("desde la elección se llega a cada formulario", async () => {
  renderizarEn("/registro");
  userEvent.click(await screen.findByRole("link", { name: /Quiero colaborar/ }));
  expect(await screen.findByRole("heading", { name: "Registrarme para colaborar" })).toBeInTheDocument();
});

test("registra una persona con sus cuentas y medios, y abre la sesión", async () => {
  const pedidos = responderCon(({ url }) => {
    if (url.startsWith("/auth")) return { status: 201, data: SESION_PERSONA };
    return { status: 200, data: url === "/habilidades" ? [] : PERFIL_NUEVO };
  });
  renderizarEn("/registro/persona");

  await completarCredenciales();
  escribir("Nombre de fantasía", "Ana Dev");
  escribir("Pronombres (opcional)", "ella, elle");
  userEvent.click(screen.getByRole("button", { name: "Agregar cuenta" }));
  userEvent.selectOptions(screen.getByLabelText("Tipo de cuenta 1"), "GitLab");
  escribir("Usuario de la cuenta 1", "anadev");
  userEvent.click(screen.getByRole("button", { name: "Agregar medio de contacto" }));
  escribir("Dato de contacto 1", "ana@example.org");
  userEvent.click(screen.getByRole("checkbox"));
  crearCuenta();

  expect(await screen.findByText(/Ya tenés tu cuenta/)).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Mi perfil" })).toBeInTheDocument();
  expect(leerToken()).toBe("abc");
  expect(pedidos[0].url).toBe("/auth/registro/persona-colaboradora");
  expect(cuerpoDe(pedidos[0])).toEqual({
    email: "nueva@example.org",
    password: "clave-segura",
    nombreFantasia: "Ana Dev",
    pronombres: ["ella", "elle"],
    cuentas: [{ tipo: "GitLab", nombreUsuario: "anadev" }],
    mediosDeContacto: [{ tipo: "Email", valor: "ana@example.org" }],
    aceptaMensajeriaInterna: true,
  });
});

test("una fila agregada y sin completar no se manda ni cuenta como identificación", async () => {
  const pedidos = responderCon(() => ({ status: 201, data: SESION_PERSONA }));
  renderizarEn("/registro/persona");

  await completarCredenciales();
  userEvent.click(screen.getByRole("button", { name: "Agregar cuenta" }));
  crearCuenta();

  expect(await screen.findByRole("alert")).toHaveTextContent("nombre de fantasía, una cuenta");
  expect(pedidos).toHaveLength(0);
});

test("nombre sin apellido no alcanza para identificarse", async () => {
  const pedidos = responderCon(() => ({ status: 201, data: SESION_PERSONA }));
  renderizarEn("/registro/persona");

  await completarCredenciales();
  escribir("Nombre", "Ana");
  crearCuenta();

  expect(await screen.findByRole("alert")).toBeInTheDocument();
  expect(pedidos).toHaveLength(0);
});

test.each([
  ["corta", "corta", "al menos 8 caracteres"],
  ["clave-segura", "otra-clave", "no coinciden"],
])("rechaza las contraseñas %s / %s sin llamar al backend", async (password, repetir, mensaje) => {
  const pedidos = responderCon(() => ({ status: 201, data: SESION_PERSONA }));
  renderizarEn("/registro/persona");

  await completarCredenciales(password, repetir);
  escribir("Nombre de fantasía", "Ana Dev");
  crearCuenta();

  expect(await screen.findByRole("alert")).toHaveTextContent(mensaje);
  expect(pedidos).toHaveLength(0);
});

test("registra un colectivo sin mandar los campos opcionales vacíos", async () => {
  const pedidos = responderCon(() => ({ status: 201, data: SESION_COLECTIVO }));
  renderizarEn("/registro/colectivo");

  await completarCredenciales();
  escribir("Nombre del colectivo", "Asamblea Boedo");
  escribir("Descripción", "Vecinos del barrio");
  userEvent.selectOptions(screen.getByLabelText("Tipo de colectivo"), "Asamblea");
  userEvent.selectOptions(screen.getByLabelText("Provincia (opcional)"), "CABA");
  crearCuenta();

  expect(await screen.findByText(/Tu colectivo ya está registrado/)).toBeInTheDocument();
  expect(pedidos[0].url).toBe("/auth/registro/colectivo");
  expect(cuerpoDe(pedidos[0])).toEqual({
    email: "nueva@example.org",
    password: "clave-segura",
    nombre: "Asamblea Boedo",
    descripcion: "Vecinos del barrio",
    tipo: "Asamblea",
    provincia: "CABA",
  });
});

test("un email repetido muestra el error del backend y permite reintentar", async () => {
  responderCon(() => ({ status: 409, data: { status: "fail", message: "Ya existe un usuario registrado con ese email" } }));
  renderizarEn("/registro/persona");

  await completarCredenciales();
  escribir("Nombre de fantasía", "Ana Dev");
  crearCuenta();

  expect(await screen.findByRole("alert")).toHaveTextContent("Ya existe un usuario");
  expect(leerToken()).toBeNull();
  expect(screen.getByRole("button", { name: "Crear cuenta" })).toBeEnabled();
});

test("con sesión abierta no se puede entrar al registro", async () => {
  guardarToken("abc");
  responderCon(() => ({ status: 200, data: SESION_PERSONA.usuario }));
  renderizarEn("/registro/persona");

  expect(await screen.findByRole("heading", { name: "Código a Voluntad" })).toBeInTheDocument();
  expect(screen.queryByRole("heading", { name: "Registrarme para colaborar" })).not.toBeInTheDocument();
});

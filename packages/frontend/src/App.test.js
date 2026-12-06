import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { guardarToken, leerToken } from "./auth/almacenToken";
import { Roles } from "./auth/roles";
import { renderizarEn, responderCon } from "./utilsDeTest";

const PERSONA = {
  id: "u1",
  rol: Roles.PERSONA_COLABORADORA,
  email: "ana.gomez@example.org",
  nombreVisible: "Ana Gómez",
};
const COLECTIVO = {
  id: "u2",
  rol: Roles.COLECTIVO,
  email: "asamblea.chacabuco@example.org",
  nombreVisible: "Colectivo Chacabuco",
};

beforeEach(() => localStorage.clear());

test("sin sesión, una ruta privada lleva al login", async () => {
  renderizarEn("/mensajes");
  expect(await screen.findByRole("heading", { name: "Iniciar sesión" })).toBeInTheDocument();
});

test("al iniciar sesión guarda el token y vuelve a la página que pidió", async () => {
  const pedidos = responderCon(() => ({ status: 200, data: { token: "abc", usuario: PERSONA } }));
  renderizarEn("/mensajes");

  userEvent.type(await screen.findByLabelText("Email"), PERSONA.email);
  userEvent.type(screen.getByLabelText("Contraseña"), "demo1234");
  userEvent.click(screen.getByRole("button", { name: "Ingresar" }));

  expect(await screen.findByRole("heading", { name: "Mensajes recibidos" })).toBeInTheDocument();
  expect(leerToken()).toBe("abc");
  expect(pedidos[0].url).toBe("/auth/login");
});

test("con credenciales incorrectas muestra el mensaje del backend y no abre sesión", async () => {
  responderCon(() => ({ status: 401, data: { status: "fail", message: "Email o contraseña incorrectos" } }));
  renderizarEn("/login");

  userEvent.type(await screen.findByLabelText("Email"), PERSONA.email);
  userEvent.type(screen.getByLabelText("Contraseña"), "otra-clave");
  userEvent.click(screen.getByRole("button", { name: "Ingresar" }));

  expect(await screen.findByRole("alert")).toHaveTextContent("Email o contraseña incorrectos");
  expect(leerToken()).toBeNull();
});

test("con un token guardado recupera la sesión y lo manda en los pedidos", async () => {
  guardarToken("abc");
  const pedidos = responderCon(() => ({ status: 200, data: PERSONA }));
  renderizarEn("/mensajes");

  expect(await screen.findByRole("heading", { name: "Mensajes recibidos" })).toBeInTheDocument();
  expect(pedidos[0].url).toBe("/auth/me");
  expect(pedidos[0].headers.Authorization).toBe("Bearer abc");
});

test("un token vencido cierra la sesión y lleva al login", async () => {
  guardarToken("vencido");
  responderCon(() => ({ status: 401, data: { status: "fail", message: "Token inválido" } }));
  renderizarEn("/mensajes");

  expect(await screen.findByRole("heading", { name: "Iniciar sesión" })).toBeInTheDocument();
  expect(leerToken()).toBeNull();
});

test("cerrar sesión desde una pantalla privada lleva al inicio, no al login", async () => {
  guardarToken("abc");
  responderCon(() => ({ status: 200, data: PERSONA }));
  renderizarEn("/mensajes");

  userEvent.click(await screen.findByRole("button", { name: "Cerrar sesión" }));

  expect(await screen.findByRole("heading", { name: "Código a Voluntad" })).toBeInTheDocument();
  expect(screen.queryByRole("heading", { name: "Iniciar sesión" })).not.toBeInTheDocument();
  expect(leerToken()).toBeNull();
});

test("un rol sin permiso no ve la pantalla", async () => {
  guardarToken("abc");
  responderCon(() => ({ status: 200, data: COLECTIVO }));
  renderizarEn("/mi-perfil");

  expect(await screen.findByRole("alert")).toHaveTextContent("no está disponible para tu tipo de cuenta");
  expect(screen.queryByRole("heading", { name: "Mi perfil" })).not.toBeInTheDocument();
});

test("el navbar del colectivo mantiene sus enlaces separados de los datos de sesión", async () => {
  guardarToken("abc");
  responderCon(() => ({ status: 200, data: COLECTIVO }));
  renderizarEn("/");

  await screen.findByRole("link", { name: "Mis proyectos" });
  const nav = within(await screen.findByRole("navigation", { name: "Principal" }));

  expect(nav.getByRole("link", { name: "Mis proyectos" })).toBeInTheDocument();
  expect(nav.getByRole("link", { name: "Mi organización" })).toBeInTheDocument();
  expect(nav.getByRole("link", { name: "Mensajes" })).toBeInTheDocument();
  expect(screen.getByText(COLECTIVO.nombreVisible)).toBeInTheDocument();
});

test("el navbar muestra el nombre de la persona en lugar del email", async () => {
  guardarToken("abc");
  responderCon(() => ({ status: 200, data: PERSONA }));
  renderizarEn("/");

  expect(await screen.findByText(PERSONA.nombreVisible)).toBeInTheDocument();
  expect(screen.queryByText(PERSONA.email)).not.toBeInTheDocument();
});

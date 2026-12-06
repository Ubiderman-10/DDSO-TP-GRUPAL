import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { AuthProvider, useAuth } from "../../auth/AuthContext";
import { guardarToken } from "../../auth/almacenToken";
import { Roles } from "../../auth/roles";
import { responderCon } from "../../utilsDeTest";
import { BotonPostularme } from "./BotonPostularme";

const PERSONA = { id: "u1", rol: Roles.PERSONA_COLABORADORA, email: "nube@demo.org" };
const COLECTIVO = { id: "u2", rol: Roles.COLECTIVO, email: "redsolidariasur@demo.org" };
const PERFIL = { id: "perf-1", nombre: "Tester" };
const URL_POSTULAR = "/proyectos/proy-1/perfiles/perf-1/postulaciones";

// El login de verdad vuelve a `state.desde`: este muestra a dónde volvería
function LoginFalso() {
  const { state } = useLocation();
  return <p>Login (volver a {state?.desde})</p>;
}

// Muestra quién tiene la sesión, para que un test pueda esperar a que se confirme
function QuienSoy() {
  const { usuario, cargando } = useAuth();
  return <p>{cargando ? "Confirmando sesión" : `Sesión: ${usuario?.email ?? "ninguna"}`}</p>;
}

// El botón todavía no está en ninguna pantalla de develop: se monta solo, dentro de una página de proyecto falsa
function renderizarBoton() {
  render(
    <MemoryRouter initialEntries={["/proyectos/proy-1"]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <AuthProvider>
        <QuienSoy />
        <Routes>
          <Route path="/proyectos/:proyectoId" element={<BotonPostularme proyectoId="proy-1" perfil={PERFIL} />} />
          <Route path="/login" element={<LoginFalso />} />
          <Route path="/mis-postulaciones" element={<p>Pantalla Mis postulaciones</p>} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  );
}

// Simula el backend. `postular` decide la respuesta del POST; por defecto, la postulación queda pendiente
function backend({ usuario = PERSONA, postular } = {}) {
  return responderCon((config) => {
    if (config.url === "/auth/me") return { status: 200, data: usuario };
    if (config.method === "post" && config.url === URL_POSTULAR) {
      return postular ? postular(config) : { status: 201, data: { id: "post-1", estado: "Pendiente" } };
    }
    return { status: 404, data: { message: `Ruta no simulada: ${config.method} ${config.url}` } };
  });
}

const conSesion = () => guardarToken("abc");
const postulaciones = (pedidos) => pedidos.filter((p) => p.method === "post");
const abrirFormulario = async () => userEvent.click(await screen.findByRole("button", { name: "Postularme a Tester" }));

beforeEach(() => localStorage.clear());

describe("quién lo ve", () => {
  test("sin sesión invita a iniciarla y, al hacerlo, vuelve a la página del proyecto", async () => {
    backend();
    renderizarBoton();

    userEvent.click(screen.getByRole("link", { name: /Iniciá sesión como colaboradora para postularte/ }));

    expect(await screen.findByText("Login (volver a /proyectos/proy-1)")).toBeInTheDocument();
  });

  test("un colectivo no ve el botón (no se postula)", async () => {
    backend({ usuario: COLECTIVO });
    conSesion();
    renderizarBoton();

    // Recién con la sesión confirmada se sabe que es un colectivo
    expect(await screen.findByText("Sesión: redsolidariasur@demo.org")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Postularme/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Iniciá sesión/ })).not.toBeInTheDocument();
  });

  test("mientras se confirma la sesión no muestra nada (ni el botón ni la invitación a iniciar sesión)", async () => {
    backend();
    conSesion();
    renderizarBoton();

    expect(screen.getByText("Confirmando sesión")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Iniciá sesión/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Postularme/ })).not.toBeInTheDocument();
    await screen.findByRole("button", { name: "Postularme a Tester" });
  });

  test("una persona colaboradora ve el botón del perfil", async () => {
    backend();
    conSesion();
    renderizarBoton();

    expect(await screen.findByRole("button", { name: "Postularme a Tester" })).toBeInTheDocument();
  });
});

describe("postularse", () => {
  test("antes de enviar pregunta por el anonimato, sin tildar, con el foco en esa decisión", async () => {
    const pedidos = backend();
    conSesion();
    renderizarBoton();

    await abrirFormulario();

    const anonima = screen.getByRole("checkbox", { name: /Quiero que mi contribución sea anónima/ });
    expect(anonima).not.toBeChecked();
    expect(anonima).toHaveFocus();
    expect(screen.getByText(/El colectivo sí verá tus datos si acepta tu postulación/)).toBeInTheDocument();
    expect(postulaciones(pedidos)).toHaveLength(0);
  });

  test("con el anonimato tildado, la manda anónima y confirma el envío", async () => {
    const pedidos = backend();
    conSesion();
    renderizarBoton();

    await abrirFormulario();
    userEvent.click(screen.getByRole("checkbox", { name: /anónima/ }));
    userEvent.click(screen.getByRole("button", { name: "Enviar postulación" }));

    expect(await screen.findByText("Tu postulación fue enviada. El colectivo la revisará a la brevedad.")).toBeInTheDocument();
    const [pedido] = postulaciones(pedidos);
    expect(JSON.parse(pedido.data)).toEqual({ esAnonima: true });
    expect(screen.queryByRole("button", { name: "Postularme a Tester" })).not.toBeInTheDocument();
  });

  test("sin tildar, la manda pública", async () => {
    const pedidos = backend();
    conSesion();
    renderizarBoton();

    await abrirFormulario();
    userEvent.click(screen.getByRole("button", { name: "Enviar postulación" }));

    await screen.findByText(/Tu postulación fue enviada/);
    expect(JSON.parse(postulaciones(pedidos)[0].data)).toEqual({ esAnonima: false });
  });

  test("después de enviarla ofrece ir a Mis postulaciones", async () => {
    backend();
    conSesion();
    renderizarBoton();

    await abrirFormulario();
    userEvent.click(screen.getByRole("button", { name: "Enviar postulación" }));
    userEvent.click(await screen.findByRole("link", { name: "Ver mis postulaciones" }));

    expect(await screen.findByText("Pantalla Mis postulaciones")).toBeInTheDocument();
  });

  test("si el backend la rechaza (pantalla desactualizada) muestra su mensaje y no la da por enviada", async () => {
    backend({ postular: () => ({ status: 409, data: { message: "La búsqueda de colaboraciones de este proyecto no está abierta" } }) });
    conSesion();
    renderizarBoton();

    await abrirFormulario();
    userEvent.click(screen.getByRole("button", { name: "Enviar postulación" }));

    expect(await screen.findByText("La búsqueda de colaboraciones de este proyecto no está abierta")).toBeInTheDocument();
    expect(screen.queryByText(/Tu postulación fue enviada/)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Enviar postulación" })).toBeEnabled();
  });

  test("Cancelar cierra sin enviar y, al volver a abrir, el anonimato arranca sin tildar", async () => {
    const pedidos = backend();
    conSesion();
    renderizarBoton();

    await abrirFormulario();
    userEvent.click(screen.getByRole("checkbox", { name: /anónima/ }));
    userEvent.click(screen.getByRole("button", { name: "Cancelar" }));

    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    await abrirFormulario();
    expect(screen.getByRole("checkbox", { name: /anónima/ })).not.toBeChecked();
    expect(postulaciones(pedidos)).toHaveLength(0);
  });

  test("la tecla Escape también cierra sin enviar", async () => {
    const pedidos = backend();
    conSesion();
    renderizarBoton();

    await abrirFormulario();
    userEvent.keyboard("{Escape}");

    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Postularme a Tester" })).toBeInTheDocument();
    expect(postulaciones(pedidos)).toHaveLength(0);
  });
});

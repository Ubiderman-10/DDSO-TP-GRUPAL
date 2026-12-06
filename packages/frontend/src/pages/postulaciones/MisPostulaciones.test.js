import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { guardarToken } from "../../auth/almacenToken";
import { Roles } from "../../auth/roles";
import { renderizarEn, responderCon } from "../../utilsDeTest";

const PERSONA = { id: "u1", rol: Roles.PERSONA_COLABORADORA, email: "nube@demo.org" };
const COLECTIVO = { id: "u2", rol: Roles.COLECTIVO, email: "redsolidariasur@demo.org" };

// Como las devuelve GET /postulaciones/mias
const postulacion = (id, estado, datos = {}) => ({
  id,
  perfilId: `perfil-${id}`,
  proyectoId: `proyecto-${id}`,
  personaColaboradoraId: "persona-1",
  esAnonima: false,
  estado,
  fechaPostulacion: "2026-11-09T00:00:00.000Z",
  fechaRevision: null,
  fechaBaja: null,
  origenBaja: null,
  perfilNombre: "Tester",
  proyectoTitulo: `Proyecto ${id}`,
  colectivoNombre: "Red Solidaria Sur",
  ...datos,
});

const PENDIENTE = postulacion("p1", "Pendiente", { proyectoTitulo: "Mapa de comedores comunitarios", esAnonima: true });
const ACEPTADA = postulacion("p2", "Aceptada", { proyectoTitulo: "Portal de voluntariados", perfilNombre: "QA Automation", fechaRevision: "2026-11-10T00:00:00.000Z" });
const RECHAZADA = postulacion("p3", "Rechazada", { proyectoTitulo: "Sistema de reservas" });
const DESASOCIADA = postulacion("p4", "Baja", {
  proyectoTitulo: "Huerta comunitaria digital",
  fechaBaja: "2026-11-08T00:00:00.000Z",
  origenBaja: "Colectivo",
});

// Simula el backend. `baja` decide la respuesta de PATCH /postulaciones/:id/baja; por defecto, la deja en Baja
function backend({ usuario = PERSONA, postulaciones = [PENDIENTE, ACEPTADA, RECHAZADA, DESASOCIADA], listar, baja } = {}) {
  return responderCon((config) => {
    if (config.url === "/auth/me") return { status: 200, data: usuario };
    if (config.url === "/postulaciones/mias") return listar ? listar() : { status: 200, data: postulaciones };
    if (config.method === "patch" && config.url.endsWith("/baja")) {
      if (baja) return baja(config);
      // La respuesta de la baja no trae los nombres de proyecto, perfil y colectivo (como el backend real)
      const { proyectoTitulo, perfilNombre, colectivoNombre, ...resto } = PENDIENTE;
      return { status: 200, data: { ...resto, estado: "Baja", fechaBaja: "2026-11-11T00:00:00.000Z", origenBaja: "Persona colaboradora" } };
    }
    return { status: 404, data: { message: `Ruta no simulada: ${config.method} ${config.url}` } };
  });
}

async function abrirMisPostulaciones() {
  guardarToken("abc");
  renderizarEn("/mis-postulaciones");
  await screen.findByRole("heading", { name: "Mis postulaciones" });
}

// La tarjeta de una postulación, encontrada por el título de su proyecto
const tarjeta = async (titulo) => (await screen.findByRole("heading", { name: titulo })).closest("li");
const bajas = (pedidos) => pedidos.filter((p) => p.method === "patch");

beforeEach(() => localStorage.clear());

describe("listado", () => {
  test("muestra cada postulación con su proyecto, perfil, colectivo, estado y fecha", async () => {
    backend();
    await abrirMisPostulaciones();

    const mapa = within(await tarjeta("Mapa de comedores comunitarios"));
    expect(mapa.getByText("Pendiente")).toBeInTheDocument();
    expect(mapa.getByText(/Perfil: Tester/)).toBeInTheDocument();
    expect(mapa.getByText(/Red Solidaria Sur/)).toBeInTheDocument();
    expect(mapa.getByText("Te postulaste el 9/11/2026")).toBeInTheDocument();
    expect(mapa.getByText(/Contribución anónima/)).toBeInTheDocument();

    const portal = within(await tarjeta("Portal de voluntariados"));
    expect(portal.getByText("Aceptada")).toBeInTheDocument();
    expect(portal.getByText("Revisada el 10/11/2026")).toBeInTheDocument();
  });

  test("una baja dada por el colectivo dice quién la dio y cuándo", async () => {
    backend();
    await abrirMisPostulaciones();

    const huerta = within(await tarjeta("Huerta comunitaria digital"));
    expect(huerta.getByText("Baja")).toBeInTheDocument();
    expect(huerta.getByText("El colectivo te desasoció el 8/11/2026")).toBeInTheDocument();
  });

  test("solo las pendientes y las aceptadas se pueden dar de baja", async () => {
    backend();
    await abrirMisPostulaciones();

    expect(await screen.findByRole("button", { name: "Darme de baja de Mapa de comedores comunitarios" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Darme de baja de Portal de voluntariados" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Darme de baja de Sistema de reservas" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Darme de baja de Huerta comunitaria digital" })).not.toBeInTheDocument();
  });

  test("sin postulaciones invita a explorar los proyectos", async () => {
    backend({ postulaciones: [] });
    await abrirMisPostulaciones();

    expect(await screen.findByText(/Todavía no te postulaste a ningún perfil/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Explorá los proyectos" })).toHaveAttribute("href", "/proyectos");
  });

  test("si falla la carga muestra el error y permite reintentar", async () => {
    let intentos = 0;
    backend({
      listar: () => {
        intentos += 1;
        return intentos === 1 ? { status: 500, data: { message: "Error interno del servidor" } } : { status: 200, data: [PENDIENTE] };
      },
    });
    await abrirMisPostulaciones();

    expect(await screen.findByText("Error interno del servidor")).toBeInTheDocument();
    userEvent.click(screen.getByRole("button", { name: "Reintentar" }));

    expect(await tarjeta("Mapa de comedores comunitarios")).toBeInTheDocument();
    expect(intentos).toBe(2);
  });

  test("un colectivo no puede entrar a esta pantalla", async () => {
    backend({ usuario: COLECTIVO });
    guardarToken("abc");
    renderizarEn("/mis-postulaciones");

    expect(await screen.findByText("Esta sección no está disponible para tu tipo de cuenta.")).toBeInTheDocument();
  });
});

describe("darse de baja (acción permanente)", () => {
  const pedirBaja = async (titulo) => {
    userEvent.click(await screen.findByRole("button", { name: `Darme de baja de ${titulo}` }));
    return screen.getByRole("alertdialog", { name: `¿Darte de baja de ${titulo}?` });
  };

  test("antes de dar de baja avisa que es permanente y deja el foco en Cancelar", async () => {
    const pedidos = backend();
    await abrirMisPostulaciones();

    const confirmacion = await pedirBaja("Mapa de comedores comunitarios");

    expect(within(confirmacion).getByText(/Es permanente/)).toBeInTheDocument();
    expect(within(confirmacion).getByText(/no vas a poder volver a postularte/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cancelar" })).toHaveFocus();
    expect(bajas(pedidos)).toHaveLength(0);
  });

  test("si la postulación estaba aceptada, avisa que deja libre su lugar", async () => {
    backend();
    await abrirMisPostulaciones();

    const confirmacion = await pedirBaja("Portal de voluntariados");

    expect(within(confirmacion).getByText(/tu lugar queda libre/)).toBeInTheDocument();
  });

  test("al confirmar se da de baja: la tarjeta pasa a Baja, conserva sus datos y avisa", async () => {
    const pedidos = backend();
    await abrirMisPostulaciones();

    await pedirBaja("Mapa de comedores comunitarios");
    userEvent.click(screen.getByRole("button", { name: "Sí, darme de baja" }));

    expect(await screen.findByText("Te diste de baja de Mapa de comedores comunitarios.")).toBeInTheDocument();
    const [pedido] = bajas(pedidos);
    expect(pedido.url).toBe("/postulaciones/p1/baja");

    const mapa = within(await tarjeta("Mapa de comedores comunitarios"));
    expect(mapa.getByText("Baja")).toBeInTheDocument();
    expect(mapa.getByText(/Perfil: Tester/)).toBeInTheDocument();
    expect(mapa.getByText("Te diste de baja el 11/11/2026")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Darme de baja de Mapa de comedores comunitarios" })).not.toBeInTheDocument();
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });

  test("Cancelar no da de baja y vuelve a mostrar el botón", async () => {
    const pedidos = backend();
    await abrirMisPostulaciones();

    await pedirBaja("Mapa de comedores comunitarios");
    userEvent.click(screen.getByRole("button", { name: "Cancelar" }));

    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Darme de baja de Mapa de comedores comunitarios" })).toBeInTheDocument();
    expect(bajas(pedidos)).toHaveLength(0);
  });

  test("la tecla Escape también cancela", async () => {
    const pedidos = backend();
    await abrirMisPostulaciones();

    await pedirBaja("Mapa de comedores comunitarios");
    userEvent.keyboard("{Escape}");

    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(bajas(pedidos)).toHaveLength(0);
  });

  test("si el backend rechaza la baja, muestra su mensaje en esa tarjeta y no cambia el estado", async () => {
    backend({ baja: () => ({ status: 409, data: { message: "No se puede dar de baja una postulación en estado Rechazada" } }) });
    await abrirMisPostulaciones();

    await pedirBaja("Mapa de comedores comunitarios");
    userEvent.click(screen.getByRole("button", { name: "Sí, darme de baja" }));

    const mapa = within(await tarjeta("Mapa de comedores comunitarios"));
    expect(await mapa.findByText("No se puede dar de baja una postulación en estado Rechazada")).toBeInTheDocument();
    expect(mapa.getByText("Pendiente")).toBeInTheDocument();
    expect(screen.queryByText(/Te diste de baja de/)).not.toBeInTheDocument();
  });
});

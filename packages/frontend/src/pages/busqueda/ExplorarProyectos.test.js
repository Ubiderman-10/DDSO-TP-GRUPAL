import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { guardarToken } from "../../auth/almacenToken";
import { Roles } from "../../auth/roles";
import { renderizarEn, responderCon } from "../../utilsDeTest";
import { limpiarFiltrosGuardados } from "./ExplorarProyectos";

const NUBE = { id: "u1", rol: Roles.PERSONA_COLABORADORA, email: "nube@demo.org", personaColaboradoraId: "pc1" };
const CYPRESS = { codigo: "testing_e2e_con_cypress", titulo: "Testing E2E con Cypress" };
const NODE = { codigo: "desarrollo_backend_node_js", titulo: "Desarrollo backend con Node.js" };
const REACT = { codigo: "desarrollo_web_react", titulo: "Desarrollo Web React" };

const perfil = (datos) => ({
  descripcion: "Descripción",
  unidadCompromiso: "Horas mensuales",
  cantidadHoras: 5,
  modalidadesColaboracion: ["Gratuita"],
  limiteColaboraciones: null,
  habilidadesRequeridas: [],
  habilidadesOpcionales: [],
  habilidadesFaltantes: [],
  cantidadAceptadas: 0,
  cuposDisponibles: null,
  ...datos,
});

// Es lo que devuelve el backend para Nube en el flujo 1 de la demo
const COMPATIBLES = [
  {
    id: "p1",
    titulo: "Mapa de comedores comunitarios",
    descripcion: "Mapa web de los comedores.",
    colectivoNombre: "Red Solidaria Sur",
    busquedaAbiertaHasta: "2027-03-31T00:00:00.000Z",
    perfilesCompatibles: [perfil({ id: "f1", nombre: "Tester", coincidencia: "TOTAL", limiteColaboraciones: 1, cuposDisponibles: 1 })],
  },
  {
    id: "p2",
    titulo: "Sistema de reservas del salón comunitario",
    descripcion: "Reservas del salón.",
    colectivoNombre: "Asamblea Barrial Los Ceibos",
    busquedaAbiertaHasta: null,
    perfilesCompatibles: [perfil({ id: "f2", nombre: "Desarrollador/a Web", coincidencia: "PARCIAL", habilidadesFaltantes: [NODE] })],
  },
  {
    id: "p3",
    titulo: "Portal de voluntariados",
    descripcion: "Voluntariados.",
    colectivoNombre: "Fundación Raíces",
    busquedaAbiertaHasta: "2027-06-30T00:00:00.000Z",
    perfilesCompatibles: [perfil({ id: "f3", nombre: "QA Automation", coincidencia: "TOTAL", limiteColaboraciones: 3, cantidadAceptadas: 2, cuposDisponibles: 1 })],
  },
];

beforeEach(() => {
  localStorage.clear();
  limpiarFiltrosGuardados();
});

function backendDePersona(compatibles = () => COMPATIBLES) {
  guardarToken("abc");
  return responderCon((config) => {
    if (config.url === "/auth/me") return { status: 200, data: NUBE };
    if (config.url === "/habilidades") return { status: 200, data: [CYPRESS, REACT, NODE] };
    if (config.url === "/personas-colaboradoras/me") return { status: 200, data: { habilidades: [CYPRESS, REACT] } };
    if (config.url === "/proyectos/compatibles") return { status: 200, data: compatibles(config) };
    return { status: 404, data: { message: "No existe" } };
  });
}

const tarjeta = (titulo) => screen.getByRole("heading", { name: titulo }).closest("article");

test("la persona ve los proyectos que encajan, con la coincidencia, lo que le falta, los cupos y el plazo", async () => {
  backendDePersona();
  renderizarEn("/proyectos");

  expect(await screen.findByRole("heading", { name: "Mapa de comedores comunitarios" })).toBeInTheDocument();
  expect(screen.getByText("3 proyectos encontrados")).toBeInTheDocument();
  // se respeta el orden del backend (más recientes primero)
  expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual([
    "Mapa de comedores comunitarios",
    "Sistema de reservas del salón comunitario",
    "Portal de voluntariados",
  ]);

  const mapa = within(tarjeta("Mapa de comedores comunitarios"));
  expect(mapa.getByText("Coincidencia total")).toBeInTheDocument();
  expect(mapa.getByText("1 de 1 cupos disponibles")).toBeInTheDocument();
  expect(mapa.getByText(/Recibe postulaciones hasta el 31\/3\/2027/)).toBeInTheDocument();
  expect(mapa.getByRole("link", { name: "Ver proyecto Mapa de comedores comunitarios" })).toHaveAttribute("href", "/proyectos/p1");

  const reservas = within(tarjeta("Sistema de reservas del salón comunitario"));
  expect(reservas.getByText("Coincidencia parcial")).toBeInTheDocument();
  expect(reservas.getByText("Te falta: Desarrollo backend con Node.js")).toBeInTheDocument();
  expect(reservas.getByText("Sin límite de cupos")).toBeInTheDocument();
  expect(reservas.getByText(/sin fecha límite/)).toBeInTheDocument();

  expect(within(tarjeta("Portal de voluntariados")).getByText("1 de 3 cupos disponibles")).toBeInTheDocument();
});

test("los filtros se mandan al backend solo al buscar, y limpiar los saca", async () => {
  const pedidos = backendDePersona();
  renderizarEn("/proyectos");
  await screen.findByRole("heading", { name: "Mapa de comedores comunitarios" });

  userEvent.selectOptions(screen.getByLabelText("Modalidad"), "GRATUITA");
  userEvent.click(await screen.findByLabelText("Testing E2E con Cypress"));
  userEvent.type(screen.getByLabelText("Texto"), "mapa");
  const busquedasAntes = pedidos.filter((p) => p.url === "/proyectos/compatibles").length;
  userEvent.click(screen.getByRole("button", { name: "Buscar" }));

  await screen.findByRole("heading", { name: "Mapa de comedores comunitarios" });
  const busquedas = pedidos.filter((p) => p.url === "/proyectos/compatibles");
  expect(busquedas).toHaveLength(busquedasAntes + 1);
  expect(busquedas.at(-1).params).toEqual({
    texto: "mapa",
    habilidades: "testing_e2e_con_cypress",
    modalidad: "GRATUITA",
    orden: "recientes",
  });

  userEvent.click(screen.getByRole("button", { name: "Limpiar filtros" }));
  await screen.findByRole("heading", { name: "Mapa de comedores comunitarios" });
  expect(pedidos.filter((p) => p.url === "/proyectos/compatibles").at(-1).params).toEqual({ orden: "recientes" });
});

test("sin resultados lo explica y sugiere sumar habilidades", async () => {
  backendDePersona(() => []);
  renderizarEn("/proyectos");

  expect(await screen.findByText(/No encontramos proyectos que encajen/)).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "tu perfil" })).toHaveAttribute("href", "/mi-perfil");
});

test("si el backend falla muestra el error y permite reintentar", async () => {
  guardarToken("abc");
  let primera = true;
  responderCon((config) => {
    if (config.url === "/auth/me") return { status: 200, data: NUBE };
    if (config.url === "/habilidades") return { status: 200, data: [] };
    if (primera) {
      primera = false;
      return { status: 400, data: { message: "El parámetro modalidad debe ser alguno de: GRATUITA" } };
    }
    return { status: 200, data: COMPATIBLES };
  });
  renderizarEn("/proyectos");

  expect(await screen.findByRole("alert")).toHaveTextContent("El parámetro modalidad debe ser alguno de");
  userEvent.click(screen.getByRole("button", { name: "Reintentar" }));
  expect(await screen.findByRole("heading", { name: "Portal de voluntariados" })).toBeInTheDocument();
});

test("sin sesión se listan todos los proyectos y se invita a iniciar sesión", async () => {
  const pedidos = responderCon((config) =>
    config.url === "/proyectos"
      ? {
          status: 200,
          data: {
            items: [{ id: "p1", titulo: "Mapa de comedores comunitarios", descripcion: "Mapa", colectivoNombre: "Red Solidaria Sur", estado: "Publicado", aceptaPostulaciones: true, busquedaAbiertaHasta: null }],
            total: 1,
            page: 1,
            pageSize: 10,
            totalPages: 1,
          },
        }
      : { status: 404, data: {} },
  );
  renderizarEn("/proyectos");

  expect(await screen.findByRole("heading", { name: "Mapa de comedores comunitarios" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Iniciá sesión" })).toHaveAttribute("href", "/login");
  expect(pedidos.some((p) => p.url === "/proyectos/compatibles")).toBe(false);

  userEvent.type(screen.getByLabelText("Texto"), "huerta");
  userEvent.click(screen.getByRole("button", { name: "Buscar" }));
  await screen.findByRole("heading", { name: "Mapa de comedores comunitarios" });
  expect(pedidos.at(-1).params).toEqual({ texto: "huerta", page: 1, limit: 10 });
});

// Flujo 1, paso 2: habilidades de su perfil + modalidad gratuita + más recientes primero
test("«Usar mis habilidades» marca las del perfil y se mandan juntas, separadas por coma, con la modalidad y el orden", async () => {
  const pedidos = backendDePersona();
  renderizarEn("/proyectos");
  await screen.findByRole("heading", { name: "Mapa de comedores comunitarios" });

  userEvent.click(await screen.findByRole("button", { name: "Usar mis habilidades" }));
  await waitFor(() => expect(screen.getByLabelText("Testing E2E con Cypress")).toBeChecked());
  expect(screen.getByLabelText("Desarrollo Web React")).toBeChecked();
  expect(screen.getByLabelText("Desarrollo backend con Node.js")).not.toBeChecked();

  userEvent.selectOptions(screen.getByLabelText("Modalidad"), "GRATUITA");
  userEvent.click(screen.getByRole("button", { name: "Buscar" }));

  await waitFor(() => {
    expect(pedidos.filter((p) => p.url === "/proyectos/compatibles").at(-1).params).toEqual({
      habilidades: "testing_e2e_con_cypress,desarrollo_web_react",
      modalidad: "GRATUITA",
      orden: "recientes",
    });
  });
});

test("se puede cambiar el orden a los más antiguos primero", async () => {
  const pedidos = backendDePersona();
  renderizarEn("/proyectos");
  await screen.findByRole("heading", { name: "Mapa de comedores comunitarios" });

  userEvent.selectOptions(screen.getByLabelText("Ordenar por"), "antiguos");
  userEvent.click(screen.getByRole("button", { name: "Buscar" }));

  await waitFor(() => expect(pedidos.filter((p) => p.url === "/proyectos/compatibles").at(-1).params).toEqual({ orden: "antiguos" }));
});

test("quitar el filtro de modalidad actualiza el listado (flujo 1, paso 9)", async () => {
  const pedidos = backendDePersona();
  renderizarEn("/proyectos");
  await screen.findByRole("heading", { name: "Mapa de comedores comunitarios" });

  userEvent.selectOptions(screen.getByLabelText("Modalidad"), "GRATUITA");
  userEvent.click(screen.getByRole("button", { name: "Buscar" }));
  await waitFor(() => expect(pedidos.filter((p) => p.url === "/proyectos/compatibles").at(-1).params.modalidad).toBe("GRATUITA"));

  userEvent.selectOptions(screen.getByLabelText("Modalidad"), "");
  userEvent.click(screen.getByRole("button", { name: "Buscar" }));
  await waitFor(() => expect(pedidos.filter((p) => p.url === "/proyectos/compatibles").at(-1).params).toEqual({ orden: "recientes" }));
});

test("si no se puede traer el perfil, «Usar mis habilidades» avisa y no marca nada", async () => {
  guardarToken("abc");
  responderCon((config) => {
    if (config.url === "/auth/me") return { status: 200, data: NUBE };
    if (config.url === "/habilidades") return { status: 200, data: [CYPRESS, NODE] };
    if (config.url === "/personas-colaboradoras/me") return { status: 500, data: { message: "Error interno del servidor" } };
    if (config.url === "/proyectos/compatibles") return { status: 200, data: COMPATIBLES };
    return { status: 404, data: { message: "No existe" } };
  });
  renderizarEn("/proyectos");
  await screen.findByRole("heading", { name: "Mapa de comedores comunitarios" });

  userEvent.click(await screen.findByRole("button", { name: "Usar mis habilidades" }));

  expect(await screen.findByText(/Error interno del servidor/)).toBeInTheDocument();
  expect(screen.getByLabelText("Testing E2E con Cypress")).not.toBeChecked();
});

test("al filtrar, navegar al detalle de un proyecto y volver atrás, los filtros aplicados se conservan", async () => {
  guardarToken("abc");
  const pedidos = responderCon((config) => {
    if (config.url === "/auth/me") return { status: 200, data: NUBE };
    if (config.url === "/habilidades") return { status: 200, data: [CYPRESS, REACT, NODE] };
    if (config.url === "/personas-colaboradoras/me") return { status: 200, data: { habilidades: [CYPRESS, REACT] } };
    if (config.url === "/proyectos/compatibles") return { status: 200, data: COMPATIBLES };
    if (config.url === "/proyectos/p1") return { status: 200, data: { ...COMPATIBLES[0], perfiles: [], hitos: [] } };
    return { status: 404, data: { message: "No existe" } };
  });

  renderizarEn("/proyectos");
  await screen.findByRole("heading", { name: "Mapa de comedores comunitarios" });

  userEvent.type(screen.getByLabelText("Texto"), "mapa");
  userEvent.selectOptions(screen.getByLabelText("Modalidad"), "GRATUITA");
  userEvent.click(screen.getByRole("button", { name: "Buscar" }));

  await screen.findByRole("heading", { name: "Mapa de comedores comunitarios" });

  // Navega al detalle del proyecto
  userEvent.click(screen.getByRole("link", { name: "Ver proyecto Mapa de comedores comunitarios" }));
  expect(await screen.findByRole("link", { name: "Volver a los proyectos" })).toBeInTheDocument();

  // Vuelve a los proyectos
  userEvent.click(screen.getByRole("link", { name: "Volver a los proyectos" }));
  await screen.findByRole("heading", { name: "Mapa de comedores comunitarios" });

  // Verifica que los filtros sigan aplicados y cargados en los campos
  expect(screen.getByLabelText("Texto")).toHaveValue("mapa");
  expect(screen.getByLabelText("Modalidad")).toHaveValue("GRATUITA");
  const ultimasBusquedas = pedidos.filter((p) => p.url === "/proyectos/compatibles");
  expect(ultimasBusquedas.at(-1).params).toEqual({
    texto: "mapa",
    modalidad: "GRATUITA",
    orden: "recientes",
  });
});

test("al cambiar de página a otra sección (ej. Mi perfil), los filtros guardados se limpian", async () => {
  guardarToken("abc");
  responderCon((config) => {
    if (config.url === "/auth/me") return { status: 200, data: NUBE };
    if (config.url === "/habilidades") return { status: 200, data: [CYPRESS, REACT, NODE] };
    if (config.url === "/personas-colaboradoras/me") return { status: 200, data: { nombreFantasia: "Nube", habilidades: [CYPRESS, REACT], cuentas: [], mediosDeContacto: [] } };
    if (config.url === "/proyectos/compatibles") return { status: 200, data: COMPATIBLES };
    return { status: 404, data: { message: "No existe" } };
  });

  renderizarEn("/proyectos");
  await screen.findByRole("heading", { name: "Mapa de comedores comunitarios" });

  userEvent.type(screen.getByLabelText("Texto"), "mapa");
  userEvent.click(screen.getByRole("button", { name: "Buscar" }));
  await screen.findByRole("heading", { name: "Mapa de comedores comunitarios" });
  expect(screen.getByLabelText("Texto")).toHaveValue("mapa");

  // Cambia a otra página ("Mi perfil")
  userEvent.click(screen.getByRole("link", { name: "Mi perfil" }));
  expect(await screen.findByRole("heading", { name: "Mi perfil" })).toBeInTheDocument();

  // Vuelve a Proyectos
  userEvent.click(screen.getByRole("link", { name: "Proyectos" }));
  await screen.findByRole("heading", { name: "Mapa de comedores comunitarios" });

  // Los filtros volvieron a limpiarse
  expect(screen.getByLabelText("Texto")).toHaveValue("");
});


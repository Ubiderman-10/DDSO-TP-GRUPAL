import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderizarEn, responderCon } from "../../utilsDeTest";

const LINEA = {
  colectivoId: "c1",
  colectivoNombre: "Red Solidaria Sur",
  eventos: [
    {
      tipo: "COLABORACION_CERRADA",
      fecha: "2026-06-01T15:00:00.000Z",
      proyectoId: "pr1",
      proyectoTitulo: "Mapa de comedores comunitarios",
      perfilNombre: "Tester",
      origenBaja: "Persona colaboradora",
    },
    {
      tipo: "COLABORACION_ACEPTADA",
      fecha: "2026-05-20T14:00:00.000Z",
      proyectoId: "pr1",
      proyectoTitulo: "Mapa de comedores comunitarios",
      perfilNombre: "Tester",
    },
    {
      tipo: "LOGRO",
      fecha: "2026-05-10T00:00:00.000Z",
      proyectoId: "pr1",
      proyectoTitulo: "Mapa de comedores comunitarios",
      descripcion: "Primera versión publicada",
      porcentajeConcrecion: 55,
    },
    {
      tipo: "PROYECTO_CREADO",
      fecha: "2026-03-01T00:00:00.000Z",
      proyectoId: "pr1",
      proyectoTitulo: "Mapa de comedores comunitarios",
    },
  ],
};

beforeEach(() => localStorage.clear());

test("muestra los eventos del colectivo en el orden que manda el backend, sin pedir sesión", async () => {
  const pedidos = responderCon(() => ({ status: 200, data: LINEA }));
  renderizarEn("/colectivos/c1/linea-de-tiempo");

  // El título está desde el principio: los datos llegaron cuando aparece el nombre del colectivo
  expect(await screen.findByText("Colectivo: Red Solidaria Sur")).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Línea de tiempo" })).toBeInTheDocument();
  expect(pedidos[0].url).toBe("/colectivos/c1/linea-de-tiempo");
  expect(pedidos[0].headers.Authorization).toBeUndefined();

  const items = screen.getAllByRole("listitem");
  expect(items).toHaveLength(4);
  expect(items[0]).toHaveTextContent("Colaboración cerrada");
  expect(items[0]).toHaveTextContent("Se cerró una colaboración en el perfil Tester de Mapa de comedores comunitarios, por decisión de la persona colaboradora.");
  expect(items[1]).toHaveTextContent("Colaboración aceptada");
  expect(items[1]).toHaveTextContent("Una persona se sumó al perfil Tester de Mapa de comedores comunitarios.");
  expect(items[2]).toHaveTextContent("Nuevo logro en Mapa de comedores comunitarios: Primera versión publicada (55% de concreción).");
  expect(items[3]).toHaveTextContent("El colectivo creó el proyecto Mapa de comedores comunitarios.");
  expect(within(items[3]).getByText("1/3/2026")).toBeInTheDocument();
  expect(within(items[3]).getByRole("link", { name: "Mapa de comedores comunitarios" })).toHaveAttribute("href", "/proyectos/pr1");
});

test("si el colectivo todavía no tiene actividad, lo dice", async () => {
  responderCon(() => ({ status: 200, data: { ...LINEA, eventos: [] } }));
  renderizarEn("/colectivos/c1/linea-de-tiempo");

  expect(await screen.findByText("Este colectivo todavía no tiene actividad para mostrar.")).toBeInTheDocument();
  expect(screen.queryByRole("list")).not.toBeInTheDocument();
});

test("si el colectivo no existe muestra el error del backend y deja reintentar", async () => {
  let respuesta = { status: 404, data: { status: "fail", message: "El colectivo con ID zzz no existe" } };
  responderCon(() => respuesta);
  renderizarEn("/colectivos/zzz/linea-de-tiempo");

  expect(await screen.findByRole("alert")).toHaveTextContent("El colectivo con ID zzz no existe");

  respuesta = { status: 200, data: LINEA };
  userEvent.click(screen.getByRole("button", { name: "Reintentar" }));

  expect(await screen.findAllByRole("listitem")).toHaveLength(4);
  await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
});

test("desde la página de un proyecto se llega a la línea de tiempo de su colectivo", async () => {
  const PROYECTO = {
    id: "pr1",
    titulo: "Mapa de comedores comunitarios",
    descripcion: "Mapa web.",
    colectivoId: "c1",
    colectivoNombre: "Red Solidaria Sur",
    estado: "Publicado",
    fechaAlta: "2026-03-01T00:00:00.000Z",
    porcentajeFinalizado: 55,
    busquedaAbierta: false,
    busquedaAbiertaHasta: null,
    aceptaPostulaciones: false,
    enlaceSistemaEnFuncionamiento: null,
    enlaceCodigoFuente: null,
    perfiles: [],
    hitos: [],
  };
  responderCon((config) => ({ status: 200, data: config.url.includes("linea-de-tiempo") ? LINEA : PROYECTO }));
  renderizarEn("/proyectos/pr1");

  userEvent.click(await screen.findByRole("link", { name: "Ver la línea de tiempo del colectivo" }));

  expect(await screen.findByRole("heading", { name: "Línea de tiempo" })).toBeInTheDocument();
  expect(await screen.findAllByRole("listitem")).toHaveLength(4);
});

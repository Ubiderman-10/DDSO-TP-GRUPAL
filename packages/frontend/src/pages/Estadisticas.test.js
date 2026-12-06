import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderizarEn, responderCon } from "../utilsDeTest";

const ESTADISTICAS = {
  proyectos: { total: 4, publicados: 3, cerrados: 1, recibiendoPostulaciones: 2 },
  colectivos: 3,
  personasColaboradoras: 12,
  perfiles: 7,
  postulaciones: {
    total: 7,
    porEstado: { Pendiente: 2, Aceptada: 4, Rechazada: 1, Baja: 0 },
    colaboracionesActivas: 4,
    anonimas: 1,
  },
  habilidadesMasPedidas: [
    { codigo: "testing", titulo: "Testing automatizado", perfiles: 3 },
  ],
  generadoEl: "2026-11-14T12:00:00.000Z",
};

test("muestra las estadísticas públicas obtenidas desde /estadisticas", async () => {
  const pedidos = responderCon(() => ({ status: 200, data: ESTADISTICAS }));

  renderizarEn("/estadisticas");

  expect(await screen.findByRole("heading", { name: "Estadísticas" })).toBeInTheDocument();
  expect(screen.getByText("Personas colaboradoras")).toBeInTheDocument();
  expect(screen.getByText(/1 cerrado/)).toBeInTheDocument();
  expect(screen.getByText("Testing automatizado")).toBeInTheDocument();
  expect(screen.getByText("Pendientes")).toBeInTheDocument();
  expect(pedidos[0].url).toBe("/estadisticas");
});

test("permite reintentar cuando no se pueden cargar las estadísticas", async () => {
  let falla = true;
  responderCon(() =>
    falla
      ? { status: 503, data: { message: "Servicio no disponible" } }
      : { status: 200, data: ESTADISTICAS },
  );

  renderizarEn("/estadisticas");

  expect(await screen.findByRole("alert")).toHaveTextContent("Servicio no disponible");
  falla = false;
  userEvent.click(screen.getByRole("button", { name: "Reintentar" }));

  expect(await screen.findByText("Testing automatizado")).toBeInTheDocument();
});

import { screen } from "@testing-library/react";
import { guardarToken } from "../../auth/almacenToken";
import { Roles } from "../../auth/roles";
import { renderizarEn, responderCon } from "../../utilsDeTest";

const MENSAJE = {
  id: "n1",
  fecha: "2026-11-12T15:30:00.000Z",
  contenido: "Hola! Queremos sumarte al análisis de datos.",
  colectivoNombre: "Red Solidaria Sur",
  personaColaboradoraNombre: "Yacaré",
  perfilNombre: "Analista de Datos",
  proyectoTitulo: "Mapa de comedores comunitarios",
  mediosExternosUtilizados: [{ tipo: "Email" }, { tipo: "WhatsApp" }],
};

beforeEach(() => {
  localStorage.clear();
  guardarToken("abc");
});

test("la persona ve los mensajes recibidos con la evidencia de la réplica externa", async () => {
  const pedidos = responderCon((config) =>
    config.url === "/auth/me"
      ? { status: 200, data: { id: "u1", rol: Roles.PERSONA_COLABORADORA, email: "yacare@demo.org" } }
      // El segundo es un mensaje viejo, guardado antes de que se registrara el proyecto
      : { status: 200, data: [MENSAJE, { ...MENSAJE, id: "n2", proyectoTitulo: null, mediosExternosUtilizados: [] }] },
  );
  renderizarEn("/mensajes");

  expect(await screen.findByRole("heading", { name: "Mensajes recibidos" })).toBeInTheDocument();
  expect(await screen.findAllByRole("heading", { name: "De Red Solidaria Sur" })).toHaveLength(2);
  expect(screen.getByText("Por el perfil Analista de Datos del proyecto Mapa de comedores comunitarios")).toBeInTheDocument();
  expect(screen.getByText("Por el perfil Analista de Datos")).toBeInTheDocument();
  expect(screen.getByText("También te lo enviamos por Email y WhatsApp.")).toBeInTheDocument();
  expect(screen.getByText(/Solo por mensajería interna/)).toBeInTheDocument();
  expect(pedidos.at(-1).url).toBe("/personas-colaboradoras/me/notificaciones");
});

test("el colectivo ve los mensajes enviados y a quién se los mandó", async () => {
  const pedidos = responderCon((config) =>
    config.url === "/auth/me"
      ? { status: 200, data: { id: "u9", rol: Roles.COLECTIVO, email: "red@demo.org", colectivoId: "c1" } }
      : { status: 200, data: { items: [MENSAJE], total: 1, page: 1, pageSize: 50, totalPages: 1 } },
  );
  renderizarEn("/mensajes");

  expect(await screen.findByRole("heading", { name: "Para Yacaré" })).toBeInTheDocument();
  expect(screen.getByText("Replicado por Email y WhatsApp.")).toBeInTheDocument();
  expect(pedidos.at(-1).url).toBe("/colectivos/me/notificaciones");
});

test("sin mensajes lo dice", async () => {
  responderCon((config) =>
    config.url === "/auth/me"
      ? { status: 200, data: { id: "u1", rol: Roles.PERSONA_COLABORADORA, email: "nube@demo.org" } }
      : { status: 200, data: [] },
  );
  renderizarEn("/mensajes");

  expect(await screen.findByText("Todavía no recibiste mensajes.")).toBeInTheDocument();
});

import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { guardarToken } from "../../auth/almacenToken";
import { Roles } from "../../auth/roles";
import { renderizarEn, responderCon } from "../../utilsDeTest";

const RED = { id: "u9", rol: Roles.COLECTIVO, email: "redsolidariasur@demo.org", colectivoId: "c1" };
const ESTADISTICA = { codigo: "estadistica_descriptiva", titulo: "Estadística descriptiva" };
const RUTA = "/proyectos/p1/perfiles/f1/colaboradoras";

const PROYECTO = {
  id: "p1",
  titulo: "Mapa de comedores comunitarios",
  colectivoId: "c1",
  perfiles: [{ id: "f1", nombre: "Analista de Datos" }],
};

// Flujo 3 de la demo: Yacaré y Calden TOTAL, Tero PARCIAL y sin mensajería
const CANDIDATAS = [
  { id: "yacare", nombreFantasia: "Yacaré", aceptaMensajeriaInterna: true, coincidencia: "TOTAL", habilidadesFaltantes: [], habilidades: [] },
  { id: "calden", nombreFantasia: "Calden", aceptaMensajeriaInterna: true, coincidencia: "TOTAL", habilidadesFaltantes: [], habilidades: [] },
  { id: "tero", nombreFantasia: "Tero", aceptaMensajeriaInterna: false, coincidencia: "PARCIAL", habilidadesFaltantes: [ESTADISTICA], habilidades: [] },
];

beforeEach(() => {
  localStorage.clear();
  guardarToken("abc");
});

function backend(envio = () => ({ status: 201, data: {} })) {
  return responderCon((config) => {
    if (config.url === "/auth/me") return { status: 200, data: RED };
    if (config.url === "/proyectos/p1") return { status: 200, data: PROYECTO };
    if (config.url === "/colectivos/proyectos/p1/perfiles/f1/colaboradores") return { status: 200, data: CANDIDATAS };
    if (config.url === "/colectivos/me/notificaciones") return envio(config);
    return { status: 404, data: { message: "No existe" } };
  });
}

const fila = (nombre) => screen.getByRole("heading", { name: nombre }).closest("li");

test("muestra a cada persona con su coincidencia, y a quien no acepta mensajería no se la puede elegir", async () => {
  backend();
  renderizarEn(RUTA);

  expect(await screen.findByRole("heading", { name: "Yacaré" })).toBeInTheDocument();
  expect(screen.getByText("Analista de Datos")).toBeInTheDocument();
  expect(within(fila("Yacaré")).getByText("Coincidencia total")).toBeInTheDocument();

  const tero = within(fila("Tero"));
  expect(tero.getByText("Coincidencia parcial")).toBeInTheDocument();
  expect(tero.getByText("Le falta: Estadística descriptiva")).toBeInTheDocument();
  const casilla = tero.getByRole("checkbox", { name: "Seleccionar a Tero" });
  expect(casilla).toBeDisabled();
  expect(casilla).toHaveAccessibleDescription(/No acepta mensajería interna/);

  expect(screen.getByRole("button", { name: "Contactar (0)" })).toBeDisabled();
});

test("escribir a varias personas pide confirmación, manda un solo pedido e informa a quién le llegó", async () => {
  const pedidos = backend((config) => {
    const { personaColaboradoraIds } = JSON.parse(config.data);
    return {
      status: 201,
      data: { enviados: personaColaboradoraIds.length, resultados: personaColaboradoraIds.map((id) => ({ personaColaboradoraId: id, enviado: true })) },
    };
  });
  renderizarEn(RUTA);

  userEvent.click(await screen.findByRole("checkbox", { name: "Seleccionar a Yacaré" }));
  userEvent.click(screen.getByRole("checkbox", { name: "Seleccionar a Calden" }));
  userEvent.click(screen.getByRole("button", { name: "Contactar (2)" }));
  userEvent.type(screen.getByLabelText("Mensaje"), "Hola! Queremos sumarte al análisis de datos.");
  userEvent.click(screen.getByRole("button", { name: "Revisar y enviar" }));

  const confirmacion = screen.getByRole("alertdialog", { name: "Confirmar envío" });
  expect(confirmacion).toHaveTextContent("Vas a enviar este mensaje a Yacaré y Calden");
  expect(confirmacion).toHaveTextContent("se replica por los medios de contacto");
  expect(pedidos.filter((p) => p.method === "post")).toHaveLength(0);

  userEvent.click(within(confirmacion).getByRole("button", { name: "Sí, enviar" }));

  expect(await screen.findByRole("status")).toHaveTextContent("Enviamos el mensaje a Yacaré y Calden");
  const envios = pedidos.filter((p) => p.method === "post");
  expect(envios).toHaveLength(1);
  expect(JSON.parse(envios[0].data)).toEqual({
    personaColaboradoraIds: ["yacare", "calden"],
    perfilId: "f1",
    contenido: "Hola! Queremos sumarte al análisis de datos.",
  });
  expect(screen.getByRole("button", { name: "Contactar (0)" })).toBeDisabled();
});

test("si no salió ningún mensaje muestra el motivo de cada persona", async () => {
  backend(() => ({
    status: 422,
    data: {
      status: 422,
      message: "No se envió ningún mensaje",
      enviados: 0,
      resultados: [{ personaColaboradoraId: "yacare", enviado: false, motivo: "La persona colaboradora no acepta mensajería interna" }],
    },
  }));
  renderizarEn(RUTA);

  userEvent.click(await screen.findByRole("checkbox", { name: "Seleccionar a Yacaré" }));
  userEvent.click(screen.getByRole("button", { name: "Contactar (1)" }));
  userEvent.type(screen.getByLabelText("Mensaje"), "Hola");
  userEvent.click(screen.getByRole("button", { name: "Revisar y enviar" }));
  userEvent.click(screen.getByRole("button", { name: "Sí, enviar" }));

  expect(await screen.findByRole("alert")).toHaveTextContent("No se pudo enviar a Yacaré: La persona colaboradora no acepta mensajería interna");
});

test("una persona colaboradora no accede a la búsqueda de colaboradoras", async () => {
  responderCon(() => ({ status: 200, data: { id: "u2", rol: Roles.PERSONA_COLABORADORA, email: "a@b.c" } }));
  renderizarEn(RUTA);

  expect(await screen.findByRole("alert")).toHaveTextContent("no está disponible para tu tipo de cuenta");
});

import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { guardarToken } from "../../auth/almacenToken";
import { Roles } from "../../auth/roles";
import { renderizarEn, responderCon } from "../../utilsDeTest";

const COLECTIVO = { id: "u1", rol: Roles.COLECTIVO, email: "red@example.org", colectivoId: "c1" };
const CYPRESS = { codigo: "testing_e2e_cypress", titulo: "Testing E2E con Cypress" };
const SOAP = { codigo: "uso_de_soap_ui", titulo: "Uso de Soap UI" };
const PERFIL = {
  id: "pf1",
  nombre: "Tester",
  descripcion: "Automatiza pruebas",
  unidadCompromiso: "Horas mensuales",
  cantidadHoras: 5,
  modalidadesColaboracion: ["Gratuita"],
  limiteColaboraciones: 1,
  habilidadesRequeridas: [CYPRESS],
  habilidadesOpcionales: [SOAP],
  ocupantes: [],
};
const PROYECTO = {
  id: "p1",
  titulo: "Mapa",
  descripcion: "Descripción",
  colectivoNombre: "Red Solidaria Sur",
  colectivoId: "c1",
  estado: "Publicado",
  fechaAlta: "2026-11-01T00:00:00.000Z",
  porcentajeFinalizado: 0,
  aceptaPostulaciones: true,
  perfiles: [PERFIL],
  hitos: [],
};

beforeEach(() => {
  localStorage.clear();
  guardarToken("abc");
});

const escrituras = (pedidos) => pedidos.filter((p) => p.method !== "get");

function backend(escritura = () => ({ status: 201, data: PERFIL })) {
  return responderCon((config) => {
    if (config.url === "/auth/me") return { status: 200, data: COLECTIVO };
    if (config.url === "/habilidades") return { status: 200, data: [CYPRESS, SOAP] };
    if (config.method === "get") return { status: 200, data: PROYECTO };
    return escritura(config);
  });
}

test("crear: valida los campos obligatorios antes de llamar al backend", async () => {
  const pedidos = backend();
  renderizarEn("/proyectos/p1/perfiles/nuevo");
  await screen.findByRole("heading", { name: "Nuevo perfil" });
  await screen.findByLabelText("Nombre del perfil");

  userEvent.click(screen.getByRole("button", { name: "Crear perfil" }));

  const alertas = (await screen.findAllByRole("alert")).map((a) => a.textContent);
  expect(alertas).toEqual(
    expect.arrayContaining([
      "Ingresá un nombre para el perfil.",
      "Ingresá una descripción.",
      "Elegí la unidad de compromiso.",
      "Ingresá un número entero mayor a 0.",
      "Elegí al menos una modalidad.",
      "Elegí al menos una habilidad requerida.",
    ]),
  );
  expect(escrituras(pedidos)).toHaveLength(0);
});

test("crear manda los textos de unidad y modalidad, las habilidades como códigos y sin límite como null", async () => {
  const pedidos = backend();
  renderizarEn("/proyectos/p1/perfiles/nuevo");
  await screen.findByLabelText("Nombre del perfil");

  userEvent.type(screen.getByLabelText("Nombre del perfil"), "  Tester  ");
  userEvent.type(screen.getByLabelText("Descripción"), "Automatiza pruebas");
  userEvent.selectOptions(screen.getByLabelText("Unidad de compromiso"), "Horas totales");
  userEvent.type(screen.getByLabelText("Cantidad de horas"), "20");
  userEvent.click(screen.getByLabelText("Gratuita"));
  userEvent.selectOptions(screen.getByLabelText("Agregar una habilidad (habilidades requeridas)"), CYPRESS.codigo);
  userEvent.click(screen.getAllByRole("button", { name: "Agregar" })[0]);
  userEvent.click(screen.getByRole("button", { name: "Crear perfil" }));

  expect(await screen.findByRole("link", { name: "Volver a los proyectos" })).toBeInTheDocument();
  const [post] = escrituras(pedidos);
  expect(post.method).toBe("post");
  expect(post.url).toBe("/proyectos/p1/perfiles");
  expect(JSON.parse(post.data)).toEqual({
    nombre: "Tester",
    descripcion: "Automatiza pruebas",
    unidadCompromiso: "Horas totales",
    cantidadHoras: 20,
    modalidadesColaboracion: ["Gratuita"],
    habilidadesRequeridas: ["testing_e2e_cypress"],
    habilidadesOpcionales: [],
    limiteColaboraciones: null,
  });
});

test("una habilidad elegida como requerida ya no se ofrece como opcional", async () => {
  backend();
  renderizarEn("/proyectos/p1/perfiles/nuevo");
  await screen.findByLabelText("Nombre del perfil");

  userEvent.selectOptions(screen.getByLabelText("Agregar una habilidad (habilidades requeridas)"), CYPRESS.codigo);
  userEvent.click(screen.getAllByRole("button", { name: "Agregar" })[0]);

  const opcionales = screen.getByLabelText("Agregar una habilidad (habilidades opcionales)");
  expect(Array.from(opcionales.options).map((o) => o.value)).toEqual(["", SOAP.codigo]);
});

test("editar carga el perfil, manda un PATCH y muestra el error del backend si lo rechaza", async () => {
  const pedidos = backend(() => ({
    status: 422,
    data: { status: 422, message: "El límite no puede ser menor a las colaboraciones ya aceptadas (1)" },
  }));
  renderizarEn("/proyectos/p1/perfiles/pf1/editar");
  await screen.findByRole("heading", { name: "Editar perfil" });

  expect(await screen.findByLabelText("Nombre del perfil")).toHaveValue("Tester");
  expect(screen.getByLabelText("Unidad de compromiso")).toHaveValue("Horas mensuales");
  expect(screen.getByLabelText("Gratuita")).toBeChecked();
  expect(screen.getByText("Testing E2E con Cypress")).toBeInTheDocument();

  userEvent.click(screen.getByRole("button", { name: "Guardar cambios" }));

  expect(await screen.findByText(/no puede ser menor a las colaboraciones/)).toBeInTheDocument();
  const [patch] = escrituras(pedidos);
  expect(patch.method).toBe("patch");
  expect(patch.url).toBe("/proyectos/p1/perfiles/pf1");
  expect(JSON.parse(patch.data).limiteColaboraciones).toBe(1);
});

test("editar un perfil que no existe en el proyecto lo avisa", async () => {
  backend();
  renderizarEn("/proyectos/p1/perfiles/otro/editar");
  expect(await screen.findByText("No encontramos ese perfil en el proyecto.")).toBeInTheDocument();
});

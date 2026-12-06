import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { guardarToken } from "../../auth/almacenToken";
import { Roles } from "../../auth/roles";
import { renderizarEn, responderCon } from "../../utilsDeTest";

const USUARIO_COLECTIVO = {
  id: "u-colectivo",
  rol: Roles.COLECTIVO,
  email: "colectivo@example.org",
  colectivoId: "col-1",
};

const COLECTIVO = {
  id: "col-1",
  nombre: "Asamblea Vecinal Parque",
  descripcion: "Organización barrial en defensa del parque.",
  tipo: "Asamblea",
  pais: "Argentina",
  provincia: "CABA",
  ciudad: "Caballito",
};

function simularBackend(onPatch) {
  return responderCon((config) => {
    if (config.url === "/auth/me") {
      return { status: 200, data: USUARIO_COLECTIVO };
    }
    if (config.url === "/colectivos/mi-colectivo") {
      if (config.method === "get") {
        return { status: 200, data: COLECTIVO };
      }
      if (config.method === "patch") {
        return onPatch ? onPatch(config) : { status: 200, data: { ...COLECTIVO, ...JSON.parse(config.data) } };
      }
    }
    return { status: 404, data: { message: "No encontrado" } };
  });
}

beforeEach(() => {
  localStorage.clear();
});

test("carga y muestra los datos actuales del colectivo", async () => {
  simularBackend();
  guardarToken("token-valido");

  renderizarEn("/mi-organizacion");

  expect(await screen.findByDisplayValue("Asamblea Vecinal Parque")).toBeInTheDocument();
  expect(screen.getByDisplayValue("Organización barrial en defensa del parque.")).toBeInTheDocument();
  expect(screen.getByDisplayValue("Asamblea")).toBeInTheDocument();
  expect(screen.getByDisplayValue("CABA")).toBeInTheDocument();
  expect(screen.getByDisplayValue("Caballito")).toBeInTheDocument();
});

test("permite editar y guardar los cambios con confirmación visual", async () => {
  let cuerpoEnviado = null;
  simularBackend((config) => {
    cuerpoEnviado = JSON.parse(config.data);
    return {
      status: 200,
      data: {
        ...COLECTIVO,
        ...cuerpoEnviado,
      },
    };
  });
  guardarToken("token-valido");

  renderizarEn("/mi-organizacion");

  const inputNombre = await screen.findByDisplayValue("Asamblea Vecinal Parque");
  userEvent.clear(inputNombre);
  userEvent.type(inputNombre, "Asamblea Nueva");

  const botonGuardar = screen.getByRole("button", { name: "Guardar cambios" });
  userEvent.click(botonGuardar);

  expect(await screen.findByText("Datos de la organización actualizados correctamente.")).toBeInTheDocument();
  expect(cuerpoEnviado.nombre).toBe("Asamblea Nueva");
});

test("muestra mensaje de error cuando falla la actualización", async () => {
  simularBackend(() => ({
    status: 400,
    data: { message: "El nombre no puede estar vacío" },
  }));
  guardarToken("token-valido");

  renderizarEn("/mi-organizacion");

  const inputNombre = await screen.findByDisplayValue("Asamblea Vecinal Parque");
  userEvent.clear(inputNombre);

  const botonGuardar = screen.getByRole("button", { name: "Guardar cambios" });
  userEvent.click(botonGuardar);

  expect(await screen.findByText("El nombre no puede estar vacío")).toBeInTheDocument();
});

test("permite reintentar si falla la carga inicial", async () => {
  let fallo = true;
  responderCon((config) => {
    if (config.url === "/auth/me") return { status: 200, data: USUARIO_COLECTIVO };
    if (config.url === "/colectivos/mi-colectivo") {
      if (fallo) {
        return { status: 500, data: { message: "Error de servidor al cargar" } };
      }
      return { status: 200, data: COLECTIVO };
    }
    return { status: 404, data: {} };
  });
  guardarToken("token-valido");

  renderizarEn("/mi-organizacion");

  expect(await screen.findByText("Error de servidor al cargar")).toBeInTheDocument();

  fallo = false;
  userEvent.click(screen.getByRole("button", { name: "Reintentar" }));

  expect(await screen.findByDisplayValue("Asamblea Vecinal Parque")).toBeInTheDocument();
});

test("maneja campos devueltos como objetos { nombre } desde el backend sin romper React", async () => {
  responderCon((config) => {
    if (config.url === "/auth/me") return { status: 200, data: USUARIO_COLECTIVO };
    if (config.url === "/colectivos/mi-colectivo") {
      return {
        status: 200,
        data: {
          id: "col-1",
          nombre: "Red Solidaria",
          descripcion: "Descripción",
          tipo: { nombre: "ONG" },
          pais: { nombre: "Argentina" },
          provincia: { nombre: "CABA" },
          ciudad: "Almagro",
        },
      };
    }
    return { status: 404, data: {} };
  });
  guardarToken("token-valido");

  renderizarEn("/mi-organizacion");

  expect(await screen.findByDisplayValue("Red Solidaria")).toBeInTheDocument();
  expect(screen.getByDisplayValue("ONG")).toBeInTheDocument();
  expect(screen.getByDisplayValue("CABA")).toBeInTheDocument();
});

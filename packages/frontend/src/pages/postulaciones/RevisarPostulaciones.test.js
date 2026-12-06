import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { guardarToken } from "../../auth/almacenToken";
import { Roles } from "../../auth/roles";
import { renderizarEn, responderCon } from "../../utilsDeTest";

const USUARIO_COLECTIVO = {
  id: "u-col",
  rol: Roles.COLECTIVO,
  email: "colectivo@example.org",
  colectivoId: "col-1",
};

const PROYECTO = {
  id: "proy-1",
  titulo: "Comedor Comunitario",
  colectivoId: "col-1",
  perfiles: [
    {
      id: "perf-1",
      nombre: "Desarrolladora Frontend",
    },
  ],
};

const POSTULACION_PENDIENTE = {
  id: "post-1",
  proyectoId: "proy-1",
  perfilId: "perf-1",
  estado: "Pendiente",
  esAnonima: false,
  fechaPostulacion: "2026-11-01T10:00:00.000Z",
  fechaRevision: null,
  fechaBaja: null,
  origenBaja: null,
  colaborador: {
    id: "persona-1",
    nombre: "Laura",
    apellido: "González",
    nombreFantasia: "Lau",
    pronombres: ["ella"],
    presentacion: "Desarrolladora con ganas de colaborar",
    habilidades: [
      { codigo: "react", titulo: "React" },
    ],
  },
};

const POSTULACION_ANONIMA = {
  id: "post-2",
  proyectoId: "proy-1",
  perfilId: "perf-1",
  estado: "Pendiente",
  esAnonima: true,
  fechaPostulacion: "2026-11-02T12:00:00.000Z",
  fechaRevision: null,
  fechaBaja: null,
  origenBaja: null,
  colaborador: null,
};

const POSTULACION_ACEPTADA = {
  id: "post-3",
  proyectoId: "proy-1",
  perfilId: "perf-1",
  estado: "Aceptada",
  esAnonima: false,
  fechaPostulacion: "2026-10-25T10:00:00.000Z",
  fechaRevision: "2026-10-26T10:00:00.000Z",
  fechaBaja: null,
  origenBaja: null,
  colaborador: {
    id: "persona-2",
    nombre: "Martina",
    apellido: "Pérez",
    nombreFantasia: "",
    pronombres: ["ella"],
    presentacion: "Especialista en accesibilidad",
    habilidades: [],
  },
};

function simularBackend(modificador = () => null) {
  return responderCon((config) => {
    if (config.url === "/auth/me") return { status: 200, data: USUARIO_COLECTIVO };
    if (config.url === "/proyectos/proy-1") return { status: 200, data: PROYECTO };
    if (config.url === "/proyectos/proy-1/perfiles/perf-1/postulaciones") {
      return {
        status: 200,
        data: [POSTULACION_PENDIENTE, POSTULACION_ANONIMA, POSTULACION_ACEPTADA],
      };
    }
    const respuestaMod = modificador(config);
    if (respuestaMod) return respuestaMod;
    return { status: 404, data: { message: "No encontrado" } };
  });
}

beforeEach(() => {
  localStorage.clear();
});

test("muestra las postulaciones con datos del colaborador o nota de anónimo", async () => {
  simularBackend();
  guardarToken("token-valido");

  renderizarEn("/proyectos/proy-1/perfiles/perf-1/postulaciones");

  expect(await screen.findByText("Postulaciones para Desarrolladora Frontend")).toBeInTheDocument();
  expect(screen.getByText("Lau")).toBeInTheDocument();
  expect(screen.getByText("React")).toBeInTheDocument();
  expect(screen.getByText("Contribución anónima")).toBeInTheDocument();
  expect(screen.getByText("La colaboradora eligió postularse de forma anónima.")).toBeInTheDocument();
  expect(screen.getByText("Martina Pérez")).toBeInTheDocument();
});

test("permite aceptar una postulación pendiente", async () => {
  let pedidoAceptar = null;
  simularBackend((config) => {
    if (config.url === "/postulaciones/post-1/aceptar" && config.method === "patch") {
      pedidoAceptar = config;
      return {
        status: 200,
        data: {
          ...POSTULACION_PENDIENTE,
          estado: "Aceptada",
          fechaRevision: "2026-11-11T12:00:00.000Z",
        },
      };
    }
  });
  guardarToken("token-valido");

  renderizarEn("/proyectos/proy-1/perfiles/perf-1/postulaciones");

  const botonAceptar = await screen.findByRole("button", { name: "Aceptar postulación de Lau" });
  userEvent.click(botonAceptar);

  expect(
    await screen.findByText("Postulación aceptada exitosamente. La colaboradora ahora forma parte del proyecto."),
  ).toBeInTheDocument();
  expect(pedidoAceptar).not.toBeNull();
});

test("permite rechazar una postulación pendiente", async () => {
  let pedidoRechazar = null;
  simularBackend((config) => {
    if (config.url === "/postulaciones/post-1/rechazar" && config.method === "patch") {
      pedidoRechazar = config;
      return {
        status: 200,
        data: {
          ...POSTULACION_PENDIENTE,
          estado: "Rechazada",
          fechaRevision: "2026-11-11T12:00:00.000Z",
        },
      };
    }
  });
  guardarToken("token-valido");

  renderizarEn("/proyectos/proy-1/perfiles/perf-1/postulaciones");

  const botonRechazar = await screen.findByRole("button", { name: "Rechazar postulación de Lau" });
  userEvent.click(botonRechazar);

  expect(await screen.findByText("Postulación rechazada.")).toBeInTheDocument();
  expect(pedidoRechazar).not.toBeNull();
});

test("muestra error de conflicto si se alcanzó el límite al intentar aceptar", async () => {
  simularBackend((config) => {
    if (config.url === "/postulaciones/post-1/aceptar") {
      return {
        status: 409,
        data: { message: "Se alcanzó el límite de colaboraciones para este perfil (1 de 1)" },
      };
    }
  });
  guardarToken("token-valido");

  renderizarEn("/proyectos/proy-1/perfiles/perf-1/postulaciones");

  const botonAceptar = await screen.findByRole("button", { name: "Aceptar postulación de Lau" });
  userEvent.click(botonAceptar);

  expect(
    await screen.findByText("Se alcanzó el límite de colaboraciones para este perfil (1 de 1)"),
  ).toBeInTheDocument();
});

test("permite desasociar a una colaboradora aceptada con confirmación permanente", async () => {
  let pedidoDesasociar = null;
  simularBackend((config) => {
    if (config.url === "/postulaciones/post-3/desasociar" && config.method === "patch") {
      pedidoDesasociar = config;
      return {
        status: 200,
        data: {
          ...POSTULACION_ACEPTADA,
          estado: "Baja",
          origenBaja: "Colectivo",
          fechaBaja: "2026-11-11T15:00:00.000Z",
        },
      };
    }
  });
  guardarToken("token-valido");

  renderizarEn("/proyectos/proy-1/perfiles/perf-1/postulaciones");

  const botonDesasociar = await screen.findByRole("button", { name: "Desasociar a Martina Pérez" });
  userEvent.click(botonDesasociar);

  // Muestra el diálogo de confirmación con advertencia de permanente
  expect(screen.getByRole("alertdialog")).toBeInTheDocument();
  expect(screen.getByText(/Esta acción es permanente/)).toBeInTheDocument();

  const botonConfirmar = screen.getByRole("button", { name: "Sí, desasociar" });
  userEvent.click(botonConfirmar);

  expect(await screen.findByText("Colaboradora desasociada del proyecto exitosamente.")).toBeInTheDocument();
  expect(pedidoDesasociar).not.toBeNull();
  expect(screen.getByText("Desasociada por el colectivo el 11/11/2026")).toBeInTheDocument();
});

test("cancelar la desasociación cierra el diálogo sin enviar petición", async () => {
  let pedidos = [];
  responderCon((config) => {
    pedidos.push(config);
    if (config.url === "/auth/me") return { status: 200, data: USUARIO_COLECTIVO };
    if (config.url === "/proyectos/proy-1") return { status: 200, data: PROYECTO };
    if (config.url === "/proyectos/proy-1/perfiles/perf-1/postulaciones") {
      return { status: 200, data: [POSTULACION_ACEPTADA] };
    }
    return { status: 404, data: {} };
  });
  guardarToken("token-valido");

  renderizarEn("/proyectos/proy-1/perfiles/perf-1/postulaciones");

  const botonDesasociar = await screen.findByRole("button", { name: "Desasociar a Martina Pérez" });
  userEvent.click(botonDesasociar);

  const botonCancelar = screen.getByRole("button", { name: "Cancelar" });
  userEvent.click(botonCancelar);

  expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  expect(pedidos.some((p) => p.url?.includes("/desasociar"))).toBe(false);
});

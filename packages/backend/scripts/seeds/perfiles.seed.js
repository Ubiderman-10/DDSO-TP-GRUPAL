import { HabilidadModel } from "../../schemas/habilidadSchema.js";
import { ProyectoModel } from "../../schemas/proyectoSchema.js";
import { PerfilModel } from "../../schemas/perfilSchema.js";
import { UnidadCompromiso, ModalidadColaboracion } from "../../domain/Perfil.js";

// Los proyectos se identifican por título (los carga el seed de proyectos) y las habilidades por código.
// limiteColaboraciones es opcional: sin él, el perfil no tiene límite.
// Volver a correr el seed deja los perfiles activos otra vez (eliminado: false), por si alguno se dio de baja probando.
// Son los perfiles de la evaluación final; el comentario de cada uno dice para qué flujo o caso está.
const { GRATUITA, CON_INCENTIVO_ECONOMICO, CON_POSIBILIDAD_CONTRATACION } = ModalidadColaboracion;

const perfiles = [
  {
    // Flujos 1 y 2, casos 1 y 6: límite 1, Pampa ya tiene una postulación pendiente
    proyecto: "Mapa de comedores comunitarios",
    nombre: "Tester",
    descripcion: "Pruebas de punta a punta del mapa antes de cada publicación.",
    unidadCompromiso: UnidadCompromiso.HORAS_MENSUALES,
    cantidadHoras: 5,
    limiteColaboraciones: 1,
    modalidadesColaboracion: [GRATUITA],
    habilidadesRequeridas: ["testing_e2e_con_cypress"],
    habilidadesOpcionales: ["uso_de_soap_ui"],
  },
  {
    // Flujo 3: búsqueda de colaboradoras y contacto interno
    proyecto: "Mapa de comedores comunitarios",
    nombre: "Analista de Datos",
    descripcion: "Análisis de la demanda de cada comedor para priorizar donaciones.",
    unidadCompromiso: UnidadCompromiso.HORAS_MENSUALES,
    cantidadHoras: 15,
    modalidadesColaboracion: [CON_INCENTIVO_ECONOMICO],
    habilidadesRequeridas: ["conocimientos_de_pandas", "estadistica_descriptiva"],
    habilidadesOpcionales: ["visualizacion_de_datos"],
  },
  {
    // Flujo 1: coincidencia PARCIAL para Nube (le falta Node.js). Caso 2: sin límite
    proyecto: "Sistema de reservas del salón comunitario",
    nombre: "Desarrollador/a Web",
    descripcion: "Pantallas de reserva y API del calendario del salón.",
    unidadCompromiso: UnidadCompromiso.HORAS_SEMANALES,
    cantidadHoras: 10,
    modalidadesColaboracion: [GRATUITA, CON_POSIBILIDAD_CONTRATACION],
    habilidadesRequeridas: ["desarrollo_web_react", "desarrollo_backend_node_js"],
    habilidadesOpcionales: ["bases_de_datos_mongodb"],
  },
  {
    // Flujo 1, paso 9: solo aparece al quitar el filtro de modalidad GRATUITA
    proyecto: "Sistema de reservas del salón comunitario",
    nombre: "Diseñador/a de interfaces",
    descripcion: "Interfaz accesible para personas mayores del barrio.",
    unidadCompromiso: UnidadCompromiso.HORAS_SEMANALES,
    cantidadHoras: 6,
    limiteColaboraciones: 2,
    modalidadesColaboracion: [CON_INCENTIVO_ECONOMICO],
    habilidadesRequeridas: ["desarrollo_web_react"],
    habilidadesOpcionales: ["diseno_ux_ui", "accesibilidad_web"],
  },
  {
    // Flujo 1: límite 3 con 2 aceptadas -> "1 cupo disponible (de 3)"
    proyecto: "Portal de voluntariados",
    nombre: "QA Automation",
    descripcion: "Automatización de las pruebas del registro de voluntariados.",
    unidadCompromiso: UnidadCompromiso.HORAS_TOTALES,
    cantidadHoras: 20,
    limiteColaboraciones: 3,
    modalidadesColaboracion: [GRATUITA],
    habilidadesRequeridas: ["testing_e2e_con_cypress"],
    habilidadesOpcionales: ["testing_unitario_con_jest"],
  },
  {
    // Casos 4 y 6b: límite 2 con 2 aceptadas (completo), 1 pendiente y 1 rechazada
    proyecto: "Portal de voluntariados",
    nombre: "Desarrollador/a Backend",
    descripcion: "API de organizaciones y voluntariados.",
    unidadCompromiso: UnidadCompromiso.HORAS_SEMANALES,
    cantidadHoras: 8,
    limiteColaboraciones: 2,
    modalidadesColaboracion: [GRATUITA],
    habilidadesRequeridas: ["desarrollo_backend_node_js"],
    habilidadesOpcionales: ["bases_de_datos_mongodb"],
  },
  {
    // Caso 3: perfil de un proyecto cerrado
    proyecto: "Huerta comunitaria digital",
    nombre: "Tester",
    descripcion: "Pruebas del registro de cosechas.",
    unidadCompromiso: UnidadCompromiso.HORAS_MENSUALES,
    cantidadHoras: 4,
    modalidadesColaboracion: [GRATUITA],
    habilidadesRequeridas: ["testing_e2e_con_cypress"],
    habilidadesOpcionales: [],
  },
];

async function idsDeHabilidades(codigos) {
  const habilidades = await HabilidadModel.find({ codigo: { $in: codigos } });
  const faltantes = codigos.filter((codigo) => !habilidades.some((h) => h.codigo === codigo));
  if (faltantes.length > 0) {
    throw new Error(`Faltan habilidades en la base (¿corrió el seed de habilidades?): ${faltantes.join(", ")}`);
  }
  return habilidades.map((h) => h._id);
}

async function idDeProyecto(titulo) {
  const proyecto = await ProyectoModel.findOne({ titulo });
  if (!proyecto) {
    throw new Error(`Falta el proyecto "${titulo}" en la base (¿corrió el seed de proyectos?)`);
  }
  return proyecto._id;
}

// Idempotente: un perfil se identifica por su proyecto y su nombre.
export async function seedPerfiles() {
  for (const { proyecto: tituloProyecto, habilidadesRequeridas, habilidadesOpcionales, ...datos } of perfiles) {
    const proyecto = await idDeProyecto(tituloProyecto);
    await PerfilModel.updateOne(
      { proyecto, nombre: datos.nombre },
      {
        $set: {
          ...datos,
          eliminado: false,
          habilidadesRequeridas: await idsDeHabilidades(habilidadesRequeridas),
          habilidadesOpcionales: await idsDeHabilidades(habilidadesOpcionales),
        },
      },
      { upsert: true, runValidators: true },
    );
  }
  console.log(`Perfiles cargados: ${perfiles.length}`);
}
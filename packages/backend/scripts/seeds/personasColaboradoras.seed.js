import { HabilidadModel } from "../../schemas/habilidadSchema.js";
import { PersonaColaboradoraModel } from "../../schemas/personaColaboradoraSchema.js";
import { TipoMedioContacto } from "../../domain/MedioDeContacto.js";

// `clave` identifica a la persona para que el seed sea idempotente.
// `habilidades` son códigos de habilidades (ya cargadas por el seed de habilidades).
// Son las colaboradoras de la evaluación final, con las habilidades, la mensajería y los medios que pide cada flujo.
const persona = (nombreFantasia, presentacion, habilidades, { aceptaMensajeriaInterna = true, mediosDeContacto = [] } = {}) => ({
  clave: { nombreFantasia },
  datos: { nombreFantasia, presentacion, aceptaMensajeriaInterna, mediosDeContacto },
  habilidades,
});
const email = (valor) => ({ tipo: TipoMedioContacto.EMAIL, valor });
const whatsapp = (valor) => ({ tipo: TipoMedioContacto.WHATSAPP, valor });

const personas = [
  // Flujos 1 y 2: busca proyectos y se postula a Tester
  persona("Nube", "Tester y desarrolladora frontend. Me interesan los proyectos comunitarios.",
    ["testing_e2e_con_cypress", "desarrollo_web_react"], { mediosDeContacto: [email("nube@demo.org")] }),
  // Flujo 2: ya tiene una postulación pendiente a Tester
  persona("Pampa", "Hago testing automatizado en mis ratos libres.",
    ["testing_e2e_con_cypress"], { mediosDeContacto: [email("pampa@demo.org")] }),
  // Flujo 3: búsqueda de colaboradoras para Analista de Datos
  persona("Yacaré", "Analista de datos, me gusta contar historias con gráficos.",
    ["conocimientos_de_pandas", "estadistica_descriptiva", "visualizacion_de_datos"],
    { mediosDeContacto: [email("yacare@demo.org"), whatsapp("+5491155550101")] }),
  persona("Calden", "Estadística y Python para proyectos sociales.",
    ["conocimientos_de_pandas", "estadistica_descriptiva"]),
  persona("Tero", "Empezando con Pandas.", ["conocimientos_de_pandas"], { aceptaMensajeriaInterna: false }),
  persona("Zorzal", "Diseño de tableros y visualizaciones.", ["visualizacion_de_datos"]),
  // Ocupan 2 de los 3 cupos de QA Automation ("1 cupo disponible de 3")
  persona("Hornero", "QA con experiencia en Cypress.", ["testing_e2e_con_cypress"]),
  persona("Ñandú", "Automatización de pruebas.", ["testing_e2e_con_cypress"]),
  // Caso 4: perfil Backend con límite 2 -> 2 aceptadas, 1 pendiente y 1 rechazada
  persona("Carpincho", "Backend con Node.js.", ["desarrollo_backend_node_js"]),
  persona("Benteveo", "APIs con Express y MongoDB.", ["desarrollo_backend_node_js", "bases_de_datos_mongodb"]),
  persona("Chajá", "Node.js y bases de datos.", ["desarrollo_backend_node_js"]),
  persona("Tatú", "Backend junior.", ["desarrollo_backend_node_js"]),
];

async function idsDeHabilidades(codigos) {
  const habilidades = await HabilidadModel.find({ codigo: { $in: codigos } });
  const faltantes = codigos.filter((codigo) => !habilidades.some((h) => h.codigo === codigo));
  if (faltantes.length > 0) {
    throw new Error(`Faltan habilidades en la base (¿corrió el seed de habilidades?): ${faltantes.join(", ")}`);
  }
  return habilidades.map((h) => h._id);
}

// Idempotente: se puede correr varias veces sin duplicar personas.
export async function seedPersonasColaboradoras() {
  for (const { clave, datos, habilidades } of personas) {
    await PersonaColaboradoraModel.updateOne(
      clave,
      { $set: { ...datos, habilidades: await idsDeHabilidades(habilidades) } },
      { upsert: true, runValidators: true },
    );
  }
  console.log(`Personas colaboradoras cargadas: ${personas.length}`);
}

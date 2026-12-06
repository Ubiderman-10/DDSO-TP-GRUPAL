import { PostulacionModel } from "../../schemas/postulacionSchema.js";
import { PerfilModel } from "../../schemas/perfilSchema.js";
import { ProyectoModel } from "../../schemas/proyectoSchema.js";
import { PersonaColaboradoraModel } from "../../schemas/personaColaboradoraSchema.js";
import { EstadoPostulacion } from "../../domain/Postulacion.js";

const { PENDIENTE, ACEPTADA, RECHAZADA } = EstadoPostulacion;

// Postulaciones con las que arranca la demo de la evaluación final.
// Se cargan sin pasar por el service (no valida la búsqueda abierta ni las habilidades): son datos de partida.
const postulaciones = [
  // Flujo 2 y caso 1: Pampa ya está pendiente en Tester (límite 1, 0 aceptadas)
  { proyecto: "Mapa de comedores comunitarios", perfil: "Tester", persona: "Pampa", estado: PENDIENTE, fecha: "2026-11-09" },
  // Flujo 1: QA Automation con 2 aceptadas de 3. Una anónima: la página del proyecto la muestra sin decir quién es
  { proyecto: "Portal de voluntariados", perfil: "QA Automation", persona: "Hornero", estado: ACEPTADA, fecha: "2026-10-10" },
  { proyecto: "Portal de voluntariados", perfil: "QA Automation", persona: "Ñandú", estado: ACEPTADA, fecha: "2026-10-12", esAnonima: true },
  // Casos 4 y 6b: Backend con límite 2 -> 2 aceptadas (completo), 1 pendiente y 1 rechazada
  { proyecto: "Portal de voluntariados", perfil: "Desarrollador/a Backend", persona: "Carpincho", estado: ACEPTADA, fecha: "2026-10-08" },
  { proyecto: "Portal de voluntariados", perfil: "Desarrollador/a Backend", persona: "Benteveo", estado: ACEPTADA, fecha: "2026-10-09" },
  { proyecto: "Portal de voluntariados", perfil: "Desarrollador/a Backend", persona: "Chajá", estado: PENDIENTE, fecha: "2026-11-02" },
  { proyecto: "Portal de voluntariados", perfil: "Desarrollador/a Backend", persona: "Tatú", estado: RECHAZADA, fecha: "2026-10-20" },
];

async function buscar(Modelo, filtro, descripcion) {
  const documento = await Modelo.findOne(filtro);
  if (!documento) {
    throw new Error(`Falta ${descripcion} en la base (¿corrieron los seeds anteriores?)`);
  }
  return documento;
}

// Corre después de que seed.js vació la base: inserta sin buscar duplicados
export async function seedPostulaciones() {
  for (const { proyecto: titulo, perfil: nombrePerfil, persona: nombreFantasia, estado, fecha, esAnonima = false } of postulaciones) {
    const proyecto = await buscar(ProyectoModel, { titulo }, `el proyecto "${titulo}"`);
    const perfil = await buscar(PerfilModel, { proyecto: proyecto._id, nombre: nombrePerfil }, `el perfil "${nombrePerfil}"`);
    const persona = await buscar(PersonaColaboradoraModel, { nombreFantasia }, `la persona "${nombreFantasia}"`);
    const fechaPostulacion = new Date(fecha);

    await PostulacionModel.create({
      perfil: perfil._id,
      proyecto: proyecto._id,
      personaColaboradora: persona._id,
      esAnonima,
      estado,
      fechaPostulacion,
      // Las revisadas (aceptadas o rechazadas) se revisaron un día después de postularse
      fechaRevision: estado === PENDIENTE ? null : new Date(fechaPostulacion.getTime() + 24 * 60 * 60 * 1000),
    });
  }
  console.log(`Postulaciones cargadas: ${postulaciones.length}`);
}

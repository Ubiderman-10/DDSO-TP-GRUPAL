import { ColectivoModel } from "../../schemas/colectivoSchema.js";
import { ProyectoModel } from "../../schemas/proyectoSchema.js";

// `clave` identifica el proyecto para que el seed sea idempotente.
// Proyectos de la evaluación final. La fechaAlta fija el orden "más recientes primero" del flujo 1:
// Mapa de comedores, Sistema de reservas y Portal de voluntariados.
const proyectos = [
  {
    clave: { titulo: "Mapa de comedores comunitarios" },
    colectivo: "Red Solidaria Sur",
    datos: {
      titulo: "Mapa de comedores comunitarios",
      descripcion: "Mapa web con los comedores de la red, sus horarios y lo que necesita cada uno.",
      fechaAlta: new Date("2026-11-01"),
      busquedaAbierta: true,
      busquedaAbiertaHasta: new Date("2027-03-31"),
      enlaceSistemaEnFuncionamiento: "https://comedores.redsolidariasur.org",
      enlaceCodigoFuente: "https://github.com/red-solidaria-sur/mapa-comedores",
    },
    hitos: [
      { descripcion: "Relevamiento de los comedores de la red", porcentajeConcrecion: 30, fecha: new Date("2026-11-03") },
      { descripcion: "Primera versión del mapa publicada", porcentajeConcrecion: 55, fecha: new Date("2026-11-08") },
    ],
  },
  {
    // Caso 2: búsqueda abierta sin fecha límite (queda abierta hasta que el colectivo la cierre)
    clave: { titulo: "Sistema de reservas del salón comunitario" },
    colectivo: "Asamblea Barrial Los Ceibos",
    datos: {
      titulo: "Sistema de reservas del salón comunitario",
      descripcion: "Sistema para que los vecinos reserven el salón para talleres y eventos.",
      fechaAlta: new Date("2026-10-20"),
      busquedaAbierta: true,
      busquedaAbiertaHasta: null,
      enlaceCodigoFuente: "https://github.com/asamblea-los-ceibos/reservas-salon",
    },
    hitos: [
      { descripcion: "Relevamiento de necesidades con la asamblea", porcentajeConcrecion: 15, fecha: new Date("2026-10-25") },
    ],
  },
  {
    clave: { titulo: "Portal de voluntariados" },
    colectivo: "Fundación Raíces",
    datos: {
      titulo: "Portal de voluntariados",
      descripcion: "Portal donde las organizaciones publican voluntariados y la gente se anota.",
      fechaAlta: new Date("2026-10-05"),
      busquedaAbierta: true,
      busquedaAbiertaHasta: new Date("2027-06-30"),
      enlaceSistemaEnFuncionamiento: "https://voluntariados.fundacionraices.org",
      enlaceCodigoFuente: "https://github.com/fundacion-raices/portal-voluntariados",
    },
    hitos: [
      { descripcion: "Diseño de pantallas aprobado", porcentajeConcrecion: 40, fecha: new Date("2026-10-15") },
      { descripcion: "Registro de organizaciones funcionando", porcentajeConcrecion: 70, fecha: new Date("2026-11-05") },
    ],
  },
  {
    // Caso 3: proyecto cerrado, no recibe postulaciones ni aparece en las búsquedas
    clave: { titulo: "Huerta comunitaria digital" },
    colectivo: "Red Solidaria Sur",
    datos: {
      titulo: "Huerta comunitaria digital",
      descripcion: "Registro de siembras y cosechas de las huertas de la red.",
      fechaAlta: new Date("2026-08-01"),
      estado: "Cerrado",
      fechaCierre: new Date("2026-10-30"),
      busquedaAbierta: false,
      busquedaAbiertaHasta: null,
    },
    hitos: [
      { descripcion: "Sistema entregado a la red", porcentajeConcrecion: 100, fecha: new Date("2026-10-30") },
    ],
  },
];

async function idDeColectivo(nombre) {
  const colectivo = await ColectivoModel.findOne({ nombre });
  if (!colectivo) {
    throw new Error(`Falta el colectivo "${nombre}" en la base (¿corrió el seed de colectivos?)`);
  }
  return colectivo._id;
}

// Idempotente: no duplica proyectos ni cambia los _id de sus hitos.
export async function seedProyectos() {
  for (const { clave, colectivo, datos, hitos } of proyectos) {
    const colectivoId = await idDeColectivo(colectivo);
    await ProyectoModel.updateOne(
      clave,
      {
        // eliminado: false: volver a correr el seed deja los proyectos de demo activos otra vez, por si alguno se dio de baja probando
        $set: { ...datos, colectivo: colectivoId, eliminado: false },
        $setOnInsert: { hitos },
      },
      { upsert: true, runValidators: true },
    );

    // El colectivo también guarda sus proyectos: $addToSet no repite el id si el seed se corre de nuevo
    const { _id } = await ProyectoModel.findOne(clave);
    await ColectivoModel.updateOne({ _id: colectivoId }, { $addToSet: { proyectos: _id } });
  }
  console.log(`Proyectos cargados: ${proyectos.length}`);
}
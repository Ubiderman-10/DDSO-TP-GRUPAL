import { ColectivoModel } from "../../schemas/colectivoSchema.js";

// Los colectivos de la evaluación final (flujos 1, 2 y 3)
const colectivos = [
  {
    nombre: "Red Solidaria Sur",
    descripcion: "Red de comedores y merenderos comunitarios del sur del conurbano",
    tipo: { nombre: "ONG" },
    pais: { nombre: "Argentina" },
    provincia: { nombre: "Buenos Aires" },
    ciudad: "Lomas de Zamora",
  },
  {
    nombre: "Asamblea Barrial Los Ceibos",
    descripcion: "Asamblea de vecinos que gestiona el salón comunitario del barrio",
    tipo: { nombre: "Asamblea" },
    pais: { nombre: "Argentina" },
    provincia: { nombre: "CABA" },
    ciudad: "Parque Patricios",
  },
  {
    nombre: "Fundación Raíces",
    descripcion: "Fundación que conecta voluntariado con organizaciones sociales",
    tipo: { nombre: "Fundación" },
    pais: { nombre: "Argentina" },
    provincia: { nombre: "Córdoba" },
    ciudad: "Córdoba Capital",
  },
];

export async function seedColectivos() {
  await ColectivoModel.bulkWrite(
    colectivos.map((colectivo) => ({
      updateOne: {
        filter: { nombre: colectivo.nombre },
        update: { $set: colectivo },
        upsert: true,
      },
    })),
  );
  console.log(`Colectivos cargados: ${colectivos.length}`);
}

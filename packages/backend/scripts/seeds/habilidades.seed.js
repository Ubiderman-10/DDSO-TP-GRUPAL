import { HabilidadModel } from "../../schemas/habilidadSchema.js";
import { Habilidad } from "../../domain/Habilidad.js";

const habilidades = [
  { titulo: "Desarrollo Web React", descripcion: "Construcción de interfaces web con React" },
  { titulo: "Desarrollo Backend Node.js", descripcion: "APIs y servicios del lado servidor con Node.js y Express" },
  { titulo: "Testing E2E con Cypress", descripcion: "Pruebas end to end automatizadas con Cypress" },
  { titulo: "Testing Unitario con Jest", descripcion: "Tests unitarios de JavaScript con Jest" },
  { titulo: "Uso de Soap UI", descripcion: "Pruebas de servicios web con SoapUI" },
  { titulo: "Conocimientos de Pandas", descripcion: "Análisis y manipulación de datos con Pandas" },
  { titulo: "Estadística descriptiva", descripcion: "Resumen e interpretación de datos con medidas estadísticas" },
  { titulo: "Visualización de datos", descripcion: "Gráficos y tableros para comunicar resultados" },
  { titulo: "Bases de Datos MongoDB", descripcion: "Modelado y consultas en bases de datos documentales" },
  { titulo: "Bases de Datos SQL", descripcion: "Modelado relacional y consultas SQL" },
  { titulo: "Diseño UX/UI", descripcion: "Diseño de experiencia e interfaces de usuario" },
  { titulo: "Accesibilidad Web", descripcion: "Buenas prácticas de accesibilidad en aplicaciones web" },
  { titulo: "Docker y Despliegue", descripcion: "Contenedores y despliegue de aplicaciones" },
  { titulo: "Git y GitHub", descripcion: "Control de versiones y trabajo colaborativo con Git" },
].map((habilidad) => ({ ...habilidad, codigo: Habilidad.codigoDesdeTitulo(habilidad.titulo) }));

// Idempotente: se puede correr varias veces sin duplicar ni cambiar los _id,
// que luego van a ser referenciados por otras colecciones.
export async function seedHabilidades() {
  await HabilidadModel.bulkWrite(
    habilidades.map((habilidad) => ({
      updateOne: {
        filter: { codigo: habilidad.codigo },
        update: { $set: habilidad },
        upsert: true,
      },
    })),
  );
  console.log(`Habilidades cargadas: ${habilidades.length}`);
}

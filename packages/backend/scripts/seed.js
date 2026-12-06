import "dotenv/config";
import mongoose from "mongoose";
import { MongoDBClient } from "../config/database.js";
import { seedHabilidades } from "./seeds/habilidades.seed.js";
import { seedPersonasColaboradoras } from "./seeds/personasColaboradoras.seed.js";
import { seedColectivos } from "./seeds/colectivos.seed.js";
import { seedProyectos } from "./seeds/proyectos.seed.js";
import { seedPerfiles } from "./seeds/perfiles.seed.js";
import { seedUsuarios } from "./seeds/usuarios.seed.js";
import { seedPostulaciones } from "./seeds/postulaciones.seed.js";
import { NotificacionModel } from "../schemas/notificacionSchema.js";
import { HabilidadModel } from "../schemas/habilidadSchema.js";
import { PersonaColaboradoraModel } from "../schemas/personaColaboradoraSchema.js";
import { ColectivoModel } from "../schemas/colectivoSchema.js";
import { ProyectoModel } from "../schemas/proyectoSchema.js";
import { PerfilModel } from "../schemas/perfilSchema.js";
import { UsuarioModel } from "../schemas/usuarioSchema.js";
import { PostulacionModel } from "../schemas/postulacionSchema.js";

await MongoDBClient.connect();

// El seed deja la base en el estado de partida de la demo de la evaluación final: primero la VACÍA y después carga
// los datos. Sirve para volver a empezar cada vez que se ensaya. Se vacía colección por colección (y no se borra
// la base) para conservar los índices, como el único de postulaciones.
// OJO: borra todo lo que haya en la base a la que apunta el .env.
console.log(`Vaciando la base "${mongoose.connection.name}"...`);
const modelos = [NotificacionModel, PostulacionModel, UsuarioModel, PerfilModel, ProyectoModel, ColectivoModel, PersonaColaboradoraModel, HabilidadModel];
for (const Modelo of modelos) {
  await Modelo.deleteMany({});
}

// El orden importa: cada seed busca por clave lo que cargaron los anteriores
await seedHabilidades();
await seedPersonasColaboradoras();
await seedColectivos();
await seedProyectos();
await seedPerfiles();
await seedUsuarios(); // necesita las personas y los colectivos ya cargados
await seedPostulaciones(); // al final: necesita proyectos, perfiles y personas

console.log("Seed OK");
await mongoose.disconnect();

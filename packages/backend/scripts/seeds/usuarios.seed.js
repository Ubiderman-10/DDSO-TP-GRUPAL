import { UsuarioModel } from "../../schemas/usuarioSchema.js";
import { ColectivoModel } from "../../schemas/colectivoSchema.js";
import { PersonaColaboradoraModel } from "../../schemas/personaColaboradoraSchema.js";
import { RolUsuario } from "../../domain/Usuario.js";
import { HasheadorDePasswords } from "../../services/autenticacion/HasheadorDePasswords.js";

// Cuentas de demo para iniciar sesión con los datos del seed. Son datos de prueba: todas usan
// la misma contraseña y no deben existir en una base de producción.
export const PASSWORD_DEMO = "demo1234";

// Una cuenta por cada colaboradora y cada colectivo de la evaluación: <nombre sin tildes>@demo.org
const sinTildes = (texto) => texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const colaboradoras = ["Nube", "Pampa", "Yacaré", "Calden", "Tero", "Zorzal", "Hornero", "Ñandú", "Carpincho", "Benteveo", "Chajá", "Tatú"];
const colectivos = [
  { email: "redsolidariasur@demo.org", nombre: "Red Solidaria Sur" },
  { email: "losceibos@demo.org", nombre: "Asamblea Barrial Los Ceibos" },
  { email: "fundacionraices@demo.org", nombre: "Fundación Raíces" },
];

const usuarios = [
  ...colaboradoras.map((nombreFantasia) => ({
    email: `${sinTildes(nombreFantasia)}@demo.org`,
    rol: RolUsuario.PERSONA_COLABORADORA,
    persona: { nombreFantasia },
  })),
  ...colectivos.map(({ email, nombre }) => ({ email, rol: RolUsuario.COLECTIVO, colectivo: { nombre } })),
];

async function idDe(Modelo, clave) {
  const documento = await Modelo.findOne(clave);
  if (!documento) {
    throw new Error(`No encontré ${JSON.stringify(clave)} (¿corrieron los seeds anteriores?)`);
  }
  return documento._id;
}

// Idempotente: se puede correr varias veces sin duplicar usuarios (la clave es el email)
export async function seedUsuarios() {
  const hasheador = new HasheadorDePasswords();
  const passwordHash = await hasheador.hashear(PASSWORD_DEMO);

  for (const { email, rol, persona, colectivo } of usuarios) {
    const datos = {
      email,
      rol,
      passwordHash,
      personaColaboradora: persona ? await idDe(PersonaColaboradoraModel, persona) : null,
      colectivo: colectivo ? await idDe(ColectivoModel, colectivo) : null,
    };
    await UsuarioModel.updateOne({ email }, { $set: datos }, { upsert: true, runValidators: true });
  }
  console.log(`Usuarios de demo cargados: ${usuarios.length} (contraseña: ${PASSWORD_DEMO})`);
}

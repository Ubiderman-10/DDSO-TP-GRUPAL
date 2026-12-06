import { NotFoundError } from "../errors/NotFoundError.js";
import { ForbiddenError } from "../errors/ForbiddenError.js";

// Datos de contacto de una persona colaboradora. Son privados: no salen en su perfil público y solo los ve
// un colectivo que aceptó una de sus postulaciones (la regla vive en PersonaColaboradora.puedeVerDatosPersonales).
export class ContactoService {
  constructor(personaColaboradoraRepository, postulacionRepository) {
    this.personaColaboradoraRepository = personaColaboradoraRepository;
    this.postulacionRepository = postulacionRepository;
  }

  // Lista de campos permitidos: lo necesario para contactar a la persona y saber quién es, nada más.
  // Un dato que la persona no cargó sale como null (y no se omite), así la respuesta tiene siempre la misma forma.
  static toDTO(persona) {
    return {
      id: persona.id,
      nombreFantasia: persona.nombreFantasia ?? null,
      nombre: persona.nombre ?? null,
      apellido: persona.apellido ?? null,
      mediosDeContacto: (persona.mediosDeContacto ?? []).map(({ tipo, valor }) => ({ tipo, valor })),
    };
  }

  // Primero que la persona exista (404) y recién después si el colectivo tiene acceso (403)
  async obtenerDatosDeContacto({ personaColaboradoraId, colectivoId }) {
    const persona = await this.personaColaboradoraRepository.buscarPersonaPorId(personaColaboradoraId);
    if (!persona) {
      throw new NotFoundError(`La persona colaboradora con ID ${personaColaboradoraId} no existe`);
    }

    // La persona no guarda sus postulaciones: hay que cargárselas para que el dominio pueda decidir.
    // buscarDePersona trae el proyecto de cada una con su colectivo, que es lo que compara la regla.
    persona.postulaciones = await this.postulacionRepository.buscarDePersona(personaColaboradoraId);

    if (!persona.puedeVerDatosPersonales(colectivoId)) {
      throw new ForbiddenError(
        "No tenés acceso a los datos de contacto de esta persona: se comparten recién cuando aceptás una de sus postulaciones",
      );
    }

    return ContactoService.toDTO(persona);
  }
}

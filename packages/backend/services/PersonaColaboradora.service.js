import { PersonaColaboradora } from "../domain/PersonaColaboradora.js";
import { Cuenta } from "../domain/Cuenta.js";
import { MedioDeContacto } from "../domain/MedioDeContacto.js";
import { NotFoundError } from "../errors/NotFoundError.js";
import { ValidationError } from "../errors/ValidationError.js";
import { ConflictError } from "../errors/ConflictError.js";

export class PersonaColaboradoraService {
  constructor(repository, habilidadRepository) {
    this._repository = repository;
    this._habilidadRepository = habilidadRepository;
  }

  // Solo se expone lo que le corresponde al cliente de la API (sin __v, fechas internas, etc.)
  toDTO(persona) {
    return {
      id: persona.id,
      nombreFantasia: persona.nombreFantasia,
      nombre: persona.nombre,
      apellido: persona.apellido,
      pronombres: persona.pronombres,
      presentacion: persona.presentacion,
      aceptaMensajeriaInterna: persona.aceptaMensajeriaInterna,
      cuentas: persona.cuentas.map((c) => ({ nombreUsuario: c.nombreUsuario, tipo: c.tipo })),
      habilidades: persona.habilidades.map((h) => ({
        codigo: h.codigo,
        titulo: h.titulo,
        descripcion: h.descripcion,
      })),
    };
  }

  async crearPersonaColaboradora({ cuentas = [], mediosDeContacto = [], ...datos }) {
    if (!Array.isArray(cuentas)) {
      throw new ValidationError("Las cuentas deben ser una lista");
    }

    if (!Array.isArray(mediosDeContacto)) {
      throw new ValidationError("Los medios de contacto deben ser una lista");
    }

    const persona = new PersonaColaboradora({
      ...datos,
      cuentas: cuentas.map((cuenta) => new Cuenta(cuenta)),
      mediosDeContacto: this._crearMediosDeContacto(mediosDeContacto),
    });
    return this.toDTO(await this._repository.guardarPersona(persona));
  }

  _crearMediosDeContacto(datosDeMedios) {
    const medios = [];
    for (const datos of datosDeMedios) {
      const medio = new MedioDeContacto(datos);
      if (medios.some((m) => m.esIgualA(medio))) {
        throw new ConflictError(`El medio de contacto ${medio.tipo}: ${medio.valor} está repetido`);
      }
      medios.push(medio);
    }
    return medios;
  }

  async buscarPersonaColaboradoraPorId(id) {
    const persona = await this._repository.buscarPersonaPorId(id);
    if (!persona) {
      throw new NotFoundError("Persona colaboradora no encontrada");
    }
    return this.toDTO(persona);
  }

  async listarPersonasColaboradoras() {
    const personas = await this._repository.buscarTodasLasPersonas();
    return personas.map((persona) => this.toDTO(persona));
  }

  async agregarMedioDeContactoAPersona({ personaId, tipo, valor }) {
    const persona = await this._repository.buscarPersonaPorId(personaId);
    if (!persona) {
      throw new NotFoundError("Persona colaboradora no encontrada");
    }

    const medio = new MedioDeContacto({ tipo, valor });
    persona.agregarMedioDeContacto(medio);
    await this._repository.guardarPersona(persona);

    return { tipo: medio.tipo, valor: medio.valor };
  }

  async agregarHabilidadAPersona({ personaId, habilidadCodigo }) {
    const persona = await this._buscarPersona(personaId);
    await this._agregarHabilidad(persona, habilidadCodigo);
    return this.toDTO(await this._repository.guardarPersona(persona));
  }

  // --- Mi perfil: lo que hace la persona con sesión iniciada sobre sus propios datos ---

  // El perfil propio es el único lugar donde se ven los medios de contacto: los ve solo su dueña
  toDTOPrivado(persona) {
    return {
      ...this.toDTO(persona),
      mediosDeContacto: persona.mediosDeContacto.map((m) => ({ tipo: m.tipo, valor: m.valor })),
    };
  }

  async obtenerMiPerfil(personaId) {
    return this.toDTOPrivado(await this._buscarPersona(personaId));
  }

  async actualizarMiPerfil(personaId, cambios) {
    const persona = await this._buscarPersona(personaId);
    persona.actualizarDatos(cambios);
    return this.toDTOPrivado(await this._repository.guardarPersona(persona));
  }

  async reemplazarMisMediosDeContacto(personaId, mediosDeContacto) {
    if (!Array.isArray(mediosDeContacto)) {
      throw new ValidationError("Los medios de contacto deben ser una lista");
    }
    const persona = await this._buscarPersona(personaId);
    persona.reemplazarMediosDeContacto(this._crearMediosDeContacto(mediosDeContacto));
    return this.toDTOPrivado(await this._repository.guardarPersona(persona));
  }

  async reemplazarMisCuentas(personaId, cuentas) {
    if (!Array.isArray(cuentas)) {
      throw new ValidationError("Las cuentas deben ser una lista");
    }
    const persona = await this._buscarPersona(personaId);
    persona.reemplazarCuentas(cuentas.map((cuenta) => new Cuenta(cuenta)));
    return this.toDTOPrivado(await this._repository.guardarPersona(persona));
  }

  async agregarMiHabilidad(personaId, habilidadCodigo) {
    const persona = await this._buscarPersona(personaId);
    await this._agregarHabilidad(persona, habilidadCodigo);
    return this.toDTOPrivado(await this._repository.guardarPersona(persona));
  }

  async quitarMiHabilidad(personaId, habilidadCodigo) {
    const persona = await this._buscarPersona(personaId);
    persona.quitarHabilidad(habilidadCodigo);
    return this.toDTOPrivado(await this._repository.guardarPersona(persona));
  }

  async _buscarPersona(personaId) {
    const persona = await this._repository.buscarPersonaPorId(personaId);
    if (!persona) {
      throw new NotFoundError("Persona colaboradora no encontrada");
    }
    return persona;
  }

  async _agregarHabilidad(persona, habilidadCodigo) {
    // Solo se busca con un texto: un objeto como { "$regex": "..." } alteraría la consulta (inyección NoSQL)
    if (typeof habilidadCodigo !== "string" || !habilidadCodigo.trim()) {
      throw new ValidationError("habilidadCodigo debe ser un texto");
    }

    const habilidad = await this._habilidadRepository.buscarHabilidadPorCodigo(habilidadCodigo);
    if (!habilidad) {
      throw new NotFoundError("Habilidad no encontrada");
    }

    persona.agregarHabilidad(habilidad);
  }
}

import { ValidationError } from "../errors/ValidationError.js";
import { MedioDeContacto } from "./MedioDeContacto.js";

// Las referencias pueden venir como entidad, como documento poblado o como id suelto.
// Siempre se devuelve solo el id para no filtrar los datos de la entidad referenciada.
function idDe(referencia) {
  if (referencia === null || referencia === undefined) {
    return null;
  }
  if (referencia._bsontype === "ObjectId") {
    return referencia.toString();
  }
  if (typeof referencia === "object") {
    return referencia.id ?? referencia._id?.toString() ?? null;
  }
  return referencia;
}

function nombreVisible(persona) {
  if (!persona || typeof persona !== "object" || persona._bsontype === "ObjectId") return null;
  return persona.nombreFantasia || `${persona.nombre ?? ""} ${persona.apellido ?? ""}`.trim() || null;
}

export class Notificacion {
  constructor({
    id = null,
    fecha = new Date(),
    contenido,
    colectivo,
    personaColaboradora,
    perfil,
    // Copia { id, titulo } del proyecto del perfil, para que la bandeja muestre a qué proyecto se refiere.
    // Puede faltar en los mensajes guardados antes de que se registrara
    proyecto = null,
    mediosExternosUtilizados = [],
  } = {}) {
    if (typeof contenido !== "string" || !contenido.trim()) {
      throw new ValidationError("El contenido de la notificación es obligatorio y debe ser un texto no vacío");
    }

    if (!colectivo) {
      throw new ValidationError("La notificación debe tener un colectivo emisor");
    }

    if (!personaColaboradora) {
      throw new ValidationError("La notificación debe tener una persona colaboradora destinataria");
    }

    if (!perfil) {
      throw new ValidationError("La notificación debe estar asociada a un perfil de interés");
    }

    if (!(fecha instanceof Date) || isNaN(fecha.getTime())) {
      throw new ValidationError("La fecha de la notificación debe ser una instancia válida de Date");
    }

    if (!Array.isArray(mediosExternosUtilizados)) {
      throw new ValidationError("Los medios externos utilizados deben ser una lista");
    }

    // Asegurarse de que los medios de contacto sean instancias de MedioDeContacto
    const mediosNormalizados = mediosExternosUtilizados.map((medio) => {
      if (medio instanceof MedioDeContacto) {
        return medio;
      }
      return new MedioDeContacto(medio);
    });

    this.id = id;
    this.fecha = fecha;
    this.contenido = contenido.trim();
    this.colectivo = colectivo;
    this.personaColaboradora = personaColaboradora;
    this.perfil = perfil;
    this.proyecto = proyecto;
    this.mediosExternosUtilizados = mediosNormalizados;
  }

  fueReplicadaPor(tipoMedio) {
    return this.mediosExternosUtilizados.some((m) => m.tipo === tipoMedio);
  }

  agregarMedioExternoUtilizado(medioDeContacto) {
    const medio = medioDeContacto instanceof MedioDeContacto
      ? medioDeContacto
      : new MedioDeContacto(medioDeContacto);

    if (!this.mediosExternosUtilizados.some((m) => m.esIgualA(medio))) {
      this.mediosExternosUtilizados.push(medio);
    }
  }

  toJSON() {
    return {
      id: this.id,
      fecha: this.fecha,
      contenido: this.contenido,
      colectivoId: idDe(this.colectivo),
      colectivoNombre: this.colectivo?.nombre || null,
      personaColaboradoraId: idDe(this.personaColaboradora),
      // Solo si la persona viene poblada (la bandeja del colectivo): a quién se le escribió
      personaColaboradoraNombre: nombreVisible(this.personaColaboradora),
      perfilId: idDe(this.perfil),
      perfilNombre: this.perfil?.nombre || null,
      proyectoId: idDe(this.proyecto),
      proyectoTitulo: this.proyecto?.titulo || null,
      // Los datos de contacto son internos: solo se informa por qué canales se replicó
      mediosExternosUtilizados: this.mediosExternosUtilizados.map((m) => ({ tipo: m.tipo })),
    };
  }
}

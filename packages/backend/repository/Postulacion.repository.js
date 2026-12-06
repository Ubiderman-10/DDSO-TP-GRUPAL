import mongoose from "mongoose";
import { PostulacionModel } from "../schemas/postulacionSchema.js";
import { EstadoPostulacion } from "../domain/Postulacion.js";

const PENDIENTE = { estado: EstadoPostulacion.PENDIENTE };
const ACEPTADA = { estado: EstadoPostulacion.ACEPTADA };

export class PostulacionRepository {
  constructor(model = PostulacionModel) {
    this.model = model;
  }

  async guardarPostulacion(postulacion) {
    const documento = postulacion instanceof this.model ? postulacion : new this.model(postulacion);
    return await documento.save();
  }

  // Un id con formato inválido no puede existir: se responde null en vez de dejar que Mongo falle al castearlo
  async buscarPostulacionPorId(id) {
    if (!mongoose.isObjectIdOrHexString(id)) {
      return null;
    }
    return await this.model.findById(id).populate("personaColaboradora");
  }

  // Todo el historial de la persona en el proyecto (en cualquier estado y en cualquier perfil):
  // con esto se decide si puede volver a postularse (Postulacion.validarQuePuedePostularse)
  async buscarDePersonaEnProyecto(personaColaboradoraId, proyectoId) {
    if (!mongoose.isObjectIdOrHexString(personaColaboradoraId) || !mongoose.isObjectIdOrHexString(proyectoId)) {
      return [];
    }
    return await this.model.find({ personaColaboradora: personaColaboradoraId, proyecto: proyectoId });
  }

  // "Mis postulaciones": todas las de la persona, de la más reciente a la más antigua, con lo necesario
  // para mostrarlas (nombre del perfil, título del proyecto y nombre del colectivo)
  async buscarDePersona(personaColaboradoraId) {
    if (!mongoose.isObjectIdOrHexString(personaColaboradoraId)) {
      return [];
    }
    return await this.model
      .find({ personaColaboradora: personaColaboradoraId })
      .sort({ fechaPostulacion: -1 })
      .populate({ path: "perfil", select: "nombre" })
      .populate({ path: "proyecto", select: "titulo colectivo", populate: { path: "colectivo", select: "nombre" } });
  }

  // Las colaboraciones aceptadas cuentan para el límite del perfil: una baja libera el cupo porque deja de estar aceptada
  async contarAceptadasDePerfil(perfilId) {
    return await this.model.countDocuments({ perfil: perfilId, ...ACEPTADA });
  }

  // Lo mismo para varios perfiles a la vez (las búsquedas muestran los cupos de cada uno): Map de id de perfil a cantidad.
  // Un perfil sin aceptadas no figura en el Map
  async contarAceptadasPorPerfil(perfilIds) {
    const aceptadas = await this.model.find({ perfil: { $in: perfilIds }, ...ACEPTADA }).select("perfil");
    const cantidades = new Map();
    for (const { perfil } of aceptadas) {
      cantidades.set(String(perfil), (cantidades.get(String(perfil)) ?? 0) + 1);
    }
    return cantidades;
  }

  // Transición atómica PENDIENTE -> ACEPTADA: el filtro por estado hace que Mongo solo la cambie si en la base sigue
  // pendiente, en una única operación. Si otra revisión la cambió antes, no la pisa y devuelve null.
  // Replica a mano la transición de Postulacion.aceptar(), que el service ya validó sobre la copia leída.
  async aceptarSiSiguePendiente(id, fechaRevision) {
    return await this.model.findOneAndUpdate(
      { _id: id, ...PENDIENTE },
      { estado: EstadoPostulacion.ACEPTADA, fechaRevision },
      { returnDocument: "after" },
    );
  }

  // Vuelve atrás una aceptación que se pasó del límite del perfil (dos aceptaciones simultáneas sobre el último cupo).
  // Solo actúa si sigue aceptada: queda pendiente como estaba, sin fecha de revisión.
  async deshacerAceptacion(id) {
    return await this.model.findOneAndUpdate(
      { _id: id, ...ACEPTADA },
      { estado: EstadoPostulacion.PENDIENTE, fechaRevision: null },
      { returnDocument: "after" },
    );
  }

  // Quién ocupa cada perfil del proyecto. Devuelve objetos planos con perfilId: es lo que usa ProyectoService
  async buscarAceptadasDeProyecto(proyectoId) {
    const aceptadas = await this.model.find({ proyecto: proyectoId, ...ACEPTADA }).populate("personaColaboradora");
    return aceptadas.map(({ perfil, esAnonima, personaColaboradora }) => ({ perfilId: perfil, esAnonima, personaColaboradora }));
  }

  // Lista todas las postulaciones de un perfil para que el colectivo dueño pueda revisarlas.
  // Las habilidades de la persona son referencias: se resuelven acá para que el colectivo vea su título y no solo el id
  async buscarDePerfil(perfilId) {
    if (!mongoose.isObjectIdOrHexString(perfilId)) {
      return [];
    }
    return await this.model
      .find({ perfil: perfilId })
      .sort({ fechaPostulacion: -1 })
      .populate({ path: "personaColaboradora", populate: { path: "habilidades" } });
  }

  // Las colaboraciones de esos proyectos: las postulaciones aceptadas y las que fueron aceptadas y después dadas de baja.
  // Una baja SIN fechaRevision es de una postulación que se retiró estando pendiente: nunca llegó a colaborar.
  // No trae a la persona (ni siquiera su id): la línea de tiempo es pública y no puede identificar a nadie
  async buscarColaboracionesDeProyectos(proyectoIds) {
    if (proyectoIds.length === 0) {
      return [];
    }
    return await this.model
      .find({
        proyecto: { $in: proyectoIds },
        $or: [ACEPTADA, { estado: EstadoPostulacion.BAJA, fechaRevision: { $ne: null } }],
      })
      .select("proyecto perfil estado fechaRevision fechaBaja origenBaja")
      .populate({ path: "perfil", select: "nombre" });
  }

  // Devuelven la cantidad de postulaciones rechazadas. Las aceptadas y las bajas no se tocan: son historial
  async rechazarPendientesDePerfil(perfilId, ahora = new Date()) {
    return await this._rechazarPendientes({ perfil: perfilId }, ahora);
  }

  async rechazarPendientesDeProyecto(proyectoId, ahora = new Date()) {
    return await this._rechazarPendientes({ proyecto: proyectoId }, ahora);
  }

  // El updateMany no pasa por el dominio: replica a mano la transición PENDIENTE -> RECHAZADA de Postulacion.rechazar()
  async _rechazarPendientes(filtro, ahora) {
    const resultado = await this.model.updateMany(
      { ...filtro, ...PENDIENTE },
      { estado: EstadoPostulacion.RECHAZADA, fechaRevision: ahora },
    );
    return resultado.modifiedCount;
  }
}

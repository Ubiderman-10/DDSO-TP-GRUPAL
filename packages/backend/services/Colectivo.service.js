import { Colectivo } from "../domain/Colectivo.js";
import { TipoDeColectivo } from "../domain/TipoDeColectivo.js";
import { Pais } from "../domain/Pais.js";
import { Provincia } from "../domain/Provincia.js";
import { ValidationError } from "../errors/ValidationError.js";
import { NotFoundError } from "../errors/NotFoundError.js";
import { ordenarPorCoincidencia } from "./ordenDeBusqueda.js";

export class ColectivoService {
  constructor(
    colectivoRepository,
    {
      proyectoRepository = null,
      personaColaboradoraRepository = null,
      perfilRepository = null,
    } = {},
  ) {
    if (!colectivoRepository) {
      throw new Error("ColectivoRepository es requerido");
    }
    this.repository = colectivoRepository;
    this.proyectoRepository = proyectoRepository;
    this.personaColaboradoraRepository = personaColaboradoraRepository;
    this.perfilRepository = perfilRepository;
  }

  async crearColectivo({
    nombre,
    descripcion,
    tipo,
    pais = null,
    provincia = null,
    ciudad = null,
  }) {
    if (!nombre || typeof nombre !== "string" || !nombre.trim()) {
      throw new ValidationError("El nombre es requerido");
    }

    if (!descripcion || typeof descripcion !== "string" || !descripcion.trim()) {
      throw new ValidationError("La descripción es requerida");
    }

    if (!tipo) {
      throw new ValidationError("El tipo es requerido");
    }

    const tipoInstancia =
      tipo instanceof TipoDeColectivo
        ? tipo
        : new TipoDeColectivo(
            typeof tipo === "string" ? { nombre: tipo } : tipo || {},
          );

    let paisInstancia = null;
    if (pais) {
      paisInstancia =
        pais instanceof Pais
          ? pais
          : new Pais(typeof pais === "string" ? { nombre: pais } : pais);
    }

    let provinciaInstancia = null;
    if (provincia) {
      provinciaInstancia =
        provincia instanceof Provincia
          ? provincia
          : new Provincia(
              typeof provincia === "string"
                ? { nombre: provincia }
                : provincia,
            );
    }

    const colectivo = new Colectivo({
      nombre: nombre.trim(),
      descripcion: descripcion.trim(),
      tipo: tipoInstancia,
      pais: paisInstancia,
      provincia: provinciaInstancia,
      ciudad,
    });

    return await this.repository.guardarColectivo(colectivo);
  }

  async actualizarColectivo(id, { nombre, descripcion, tipo, pais, provincia, ciudad }) {
    const colectivo = await this.obtenerColectivoPorId(id);

    let tipoInstancia = undefined;
    if (tipo !== undefined) {
      tipoInstancia =
        tipo instanceof TipoDeColectivo
          ? tipo
          : new TipoDeColectivo(
              typeof tipo === "string" ? { nombre: tipo } : tipo || {},
            );
    }

    let paisInstancia = undefined;
    if (pais !== undefined) {
      if (pais === null || (typeof pais === "string" && !pais.trim())) {
        paisInstancia = null;
      } else {
        paisInstancia =
          pais instanceof Pais
            ? pais
            : new Pais(typeof pais === "string" ? { nombre: pais } : pais);
      }
    }

    let provinciaInstancia = undefined;
    if (provincia !== undefined) {
      if (provincia === null || (typeof provincia === "string" && !provincia.trim())) {
        provinciaInstancia = null;
      } else {
        provinciaInstancia =
          provincia instanceof Provincia
            ? provincia
            : new Provincia(
                typeof provincia === "string"
                  ? { nombre: provincia }
                  : provincia,
              );
      }
    }

    colectivo.actualizarDatos({
      nombre,
      descripcion,
      tipo: tipoInstancia,
      pais: paisInstancia,
      provincia: provinciaInstancia,
      ciudad,
    });

    return await this.repository.guardarColectivo(colectivo);
  }

  async obtenerColectivoPorId(id) {
    const colectivo = await this.repository.buscarColectivoPorId(id);
    if (!colectivo) {
      throw new NotFoundError(`Colectivo con id ${id} no encontrado`);
    }
    return colectivo;
  }

  async listarColectivos({ page, pageSize } = {}) {
    if (page !== undefined || pageSize !== undefined) {
      return await this.repository.buscarColectivosPaginado({ page, pageSize });
    }
    return await this.repository.buscarTodosLosColectivos();
  }

  async agregarProyectoAColectivo(colectivoId, proyecto) {
    const colectivo = await this.obtenerColectivoPorId(colectivoId);
    colectivo.agregarProyecto(proyecto);
    return await this.repository.guardarColectivo(colectivo);
  }

  // Solo el colectivo dueño del proyecto busca colaboradoras para sus perfiles
  async buscarColaboradoresParaPerfil({ proyectoId, perfilId, colectivoId, page, pageSize } = {}) {
    if (!proyectoId) {
      throw new ValidationError("El id del proyecto es requerido");
    }
    if (!perfilId) {
      throw new ValidationError("El id del perfil es requerido");
    }

    // Primero que exista (404) y después que sea del colectivo que opera (403)
    const proyecto = await this.proyectoRepository.buscarProyectoPorId(proyectoId);
    if (!proyecto) {
      throw new NotFoundError(`El proyecto con ID ${proyectoId} no existe`);
    }
    // El perfil se busca dentro del proyecto: si no existe o es de otro proyecto, 404
    const perfil = await this.perfilRepository.buscarPerfilDeProyecto(proyectoId, perfilId);
    if (!perfil) {
      throw new NotFoundError(`Perfil con id ${perfilId} no encontrado en el proyecto ${proyectoId}`);
    }
    proyecto.validarQueEsDelColectivo(colectivoId);

    // Son candidatas las personas que tienen al menos una de las habilidades requeridas (pueden postularse).
    // Primero las de coincidencia TOTAL y después las que suman más habilidades opcionales
    const habilidadIds = perfil.habilidadesRequeridas.map((habilidad) => habilidad.id);
    const personas = (await this.personaColaboradoraRepository.buscarPersonasConAlgunaHabilidad(habilidadIds))
      .filter((persona) => perfil.esCompatibleCon(persona));
    const candidatos = ordenarPorCoincidencia(personas, (persona) => [perfil, persona]);

    // Sin medios de contacto: esos solo se ven después de aceptar una postulación
    const sanitizados = candidatos.map((c) => ({
      id: c.id || c._id?.toString(),
      nombreFantasia: c.nombreFantasia,
      nombre: c.nombre,
      apellido: c.apellido,
      pronombres: c.pronombres,
      presentacion: c.presentacion,
      aceptaMensajeriaInterna: c.aceptaMensajeriaInterna,
      coincidencia: perfil.coincidenciaCon(c),
      habilidadesFaltantes: perfil.habilidadesFaltantesDe(c).map(({ codigo, titulo }) => ({ codigo, titulo })),
      habilidades: c.habilidades?.map((h) => ({
        codigo: h.codigo,
        titulo: h.titulo,
        descripcion: h.descripcion,
      })),
    }));

    if (page !== undefined || pageSize !== undefined) {
      const total = sanitizados.length;
      const p = page || 1;
      const ps = pageSize || 10;
      const skip = (p - 1) * ps;
      const items = sanitizados.slice(skip, skip + ps);
      return {
        items,
        total,
        page: p,
        pageSize: ps,
        totalPages: total === 0 ? 0 : Math.ceil(total / ps),
      };
    }

    return sanitizados;
  }
}

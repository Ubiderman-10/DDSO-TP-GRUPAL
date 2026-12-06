import { NotFoundError } from "../errors/NotFoundError.js";
import { Perfil } from "../domain/Perfil.js"
import { ConflictError } from "../errors/ConflictError.js";
import { UnprocessableEntityError } from "../errors/UnprocessableEntityError.js";

// Una habilidad poblada se muestra con sus datos; si no está poblada (ObjectId) queda solo el id
const habilidadToDTO = (h) => (typeof h?.codigo === "string" ? { codigo: h.codigo, titulo: h.titulo, descripcion: h.descripcion } : h);

export class PerfilService {
    constructor(perfilRepository, proyectoRepository, habilidadRepository, postulacionRepository){
        this.perfilRepository = perfilRepository;
        this.proyectoRepository = proyectoRepository;
        this.habilidadRepository = habilidadRepository;
        this.postulacionRepository = postulacionRepository;
    }

    // Es una lista de campos permitidos: lo que no figure acá (por ejemplo las postulaciones) no sale nunca.
    // Es estático porque no usa el estado del service: ProyectoService la usa para los perfiles que van dentro del proyecto.
    static toDTO(perfil) {
        return {
            id: perfil.id,
            nombre: perfil.nombre,
            descripcion: perfil.descripcion,
            unidadCompromiso: perfil.unidadCompromiso,
            cantidadHoras: perfil.cantidadHoras,
            modalidadesColaboracion: perfil.modalidadesColaboracion,
            limiteColaboraciones: perfil.limiteColaboraciones ?? null,
            habilidadesRequeridas: Array.from(perfil.habilidadesRequeridas ?? [], habilidadToDTO),
            habilidadesOpcionales: Array.from(perfil.habilidadesOpcionales ?? [], habilidadToDTO),
        };
    }

    async listarPerfiles(proyectoId) {
        await this._buscarProyecto(proyectoId);
        const perfiles = await this.perfilRepository.listarPerfilesPorProyecto(proyectoId);
        return perfiles.map((perfil) => PerfilService.toDTO(perfil));
    }

    async obtenerPerfil(proyectoId, perfilId) {
        await this._buscarProyecto(proyectoId);
        return PerfilService.toDTO(await this._buscarPerfil(proyectoId, perfilId));
    }

    async crearPerfil({ proyectoId, colectivoId }, datos){
        const proyecto = await this._buscarProyectoAbierto(proyectoId, colectivoId, "No se puede agregar un perfil a un proyecto cerrado");

        const {habilidadesRequeridas, habilidadesOpcionales, ...resto} = datos;

        const requeridas = await this._resolverHabilidades(habilidadesRequeridas);
        const opcionales = await this._resolverHabilidades(habilidadesOpcionales);

        const perfil = new Perfil({
            ...resto, habilidadesRequeridas:requeridas, habilidadesOpcionales:opcionales, proyecto
        });

        return PerfilService.toDTO(await this.perfilRepository.guardarPerfil(perfil));
    }

    // Los campos que no vienen en "cambios" conservan su valor actual
    async actualizarPerfil({ proyectoId, perfilId, colectivoId }, cambios) {
        await this._buscarProyectoAbierto(proyectoId, colectivoId, "No se puede modificar un perfil de un proyecto cerrado");
        const perfil = await this._buscarPerfil(proyectoId, perfilId);

        const {habilidadesRequeridas, habilidadesOpcionales, ...datos} = cambios;

        const requeridas = habilidadesRequeridas === undefined
            ? perfil.habilidadesRequeridas
            : await this._resolverHabilidades(habilidadesRequeridas);
        const opcionales = habilidadesOpcionales === undefined
            ? perfil.habilidadesOpcionales
            : await this._resolverHabilidades(habilidadesOpcionales);

        perfil.actualizarDatos(datos);
        perfil.actualizarHabilidades({ habilidadesRequeridas: requeridas, habilidadesOpcionales: opcionales });

        // Solo si se toca el límite: no puede quedar por debajo de las colaboraciones ya aceptadas (si no, no se consulta)
        if (datos.limiteColaboraciones !== undefined && perfil.tieneLimiteDeColaboraciones()) {
            perfil.validarQueElLimiteNoQuedeBajoLasAceptadas(await this.postulacionRepository.contarAceptadasDePerfil(perfil.id));
        }

        return PerfilService.toDTO(await this.perfilRepository.guardarPerfil(perfil));
    }

    async eliminarPerfil({ proyectoId, perfilId, colectivoId }) {
        await this._buscarProyectoAbierto(proyectoId, colectivoId, "No se puede eliminar un perfil de un proyecto cerrado");
        const perfil = await this._buscarPerfil(proyectoId, perfilId);
        if (!(await this.perfilRepository.softDelete(perfil.id))) {
            throw new NotFoundError(`El perfil con ID ${perfilId} no existe en este proyecto`);
        }
        // Las postulaciones pendientes a un perfil que ya no existe se rechazan; las aceptadas se conservan como historial
        await this.postulacionRepository.rechazarPendientesDePerfil(perfil.id);
    }

    async _buscarProyecto(proyectoId) {
        const proyecto = await this.proyectoRepository.buscarProyectoPorId(proyectoId);

        if (!proyecto) throw new NotFoundError(`El proyecto con ID ${proyectoId} no existe`);

        return proyecto;
    }

    // Primero que exista (404), después que quien opera sea el dueño (403) y recién ahí el estado (409)
    async _buscarProyectoAbierto(proyectoId, colectivoId, mensajeSiEstaCerrado) {
        const proyecto = await this._buscarProyecto(proyectoId);
        proyecto.validarQueEsDelColectivo(colectivoId);

        if (proyecto.proyectoCerrado()) throw new ConflictError(mensajeSiEstaCerrado);

        return proyecto;
    }

    async _buscarPerfil(proyectoId, perfilId) {
        const perfil = await this.perfilRepository.buscarPerfilDeProyecto(proyectoId, perfilId);

        if (!perfil) throw new NotFoundError(`El perfil con ID ${perfilId} no existe en este proyecto`);

        return perfil;
    }

    async _resolverHabilidades(codigos) {
        if (codigos !== undefined && !Array.isArray(codigos)) {
            throw new UnprocessableEntityError("Las habilidades deben venir en una lista de códigos");
        }
        // El código llega del body y va directo a la consulta: tiene que ser texto, nunca un objeto armado desde afuera
        // (por ejemplo { "$ne": null }, que Mongo tomaría como un operador y devolvería cualquier habilidad)
        if ((codigos ?? []).some((codigo) => typeof codigo !== "string" || !codigo.trim())) {
            throw new UnprocessableEntityError("Cada habilidad debe indicarse con su código, como texto");
        }
        const habilidades = [];
        for (const codigo of codigos ?? []) {
            const habilidad = await this.habilidadRepository.buscarHabilidadPorCodigo(codigo);
            if (!habilidad) throw new NotFoundError(`La habilidad con código ${codigo} no existe`);
            habilidades.push(habilidad);
        }
        return habilidades;
    }
}
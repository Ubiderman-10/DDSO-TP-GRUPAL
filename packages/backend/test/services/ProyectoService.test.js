import { jest } from "@jest/globals";
import { ProyectoService } from "../../services/Proyecto.service.js";
import { PersonaColaboradora } from "../../domain/PersonaColaboradora.js";
import { Habilidad } from "../../domain/Habilidad.js";
import { Hito } from "../../domain/Hito.js";
import { Perfil, UnidadCompromiso, ModalidadColaboracion } from "../../domain/Perfil.js";
import { Colectivo } from "../../domain/Colectivo.js";
import { TipoDeColectivo } from "../../domain/TipoDeColectivo.js";
import { EstadoProyecto } from "../../domain/Proyecto.js";
import { NotFoundError } from "../../errors/NotFoundError.js";
import { ConflictError } from "../../errors/ConflictError.js";
import { ForbiddenError } from "../../errors/ForbiddenError.js";
import { UnprocessableEntityError } from "../../errors/UnprocessableEntityError.js";
import { SinPostulacionesRepository } from "../../repository/SinPostulaciones.repository.js";

// Los repositorios reales usan MongoDB: en los tests de servicio se reemplazan por repositorios en memoria
class ProyectoRepositoryEnMemoria {
    constructor() {
        this._proyectos = new Map();
        this._proximoId = 1;
    }

    async guardarProyecto(proyecto) {
        // simula que la base asigna el id al guardar
        proyecto.id ??= `proyecto-${this._proximoId++}`;
        this._proyectos.set(proyecto.id, proyecto);
        return proyecto;
    }

    async buscarProyectoPorId(id) {
        return this._proyectos.get(id) || null;
    }

    async buscarTodosLosProyectos() {
        return Array.from(this._proyectos.values());
    }

    async buscarProyectosPaginado({ page = 1, pageSize = 10 } = {}) {
        const todos = await this.buscarTodosLosProyectos();
        const inicio = (page - 1) * pageSize;
        return {
            items: todos.slice(inicio, inicio + pageSize),
            total: todos.length,
            page,
            pageSize,
            totalPages: todos.length === 0 ? 0 : Math.ceil(todos.length / pageSize),
        };
    }
}

class ColectivoRepositoryEnMemoria {
    constructor() {
        this._colectivos = new Map();
    }

    async guardarColectivo(colectivo) {
        this._colectivos.set(colectivo.id, colectivo);
        return colectivo;
    }

    async buscarColectivoPorId(id) {
        return this._colectivos.get(id) || null;
    }
}

class PersonaColaboradoraRepositoryEnMemoria {
    constructor() {
        this._personas = new Map();
    }

    async buscarPersonaPorId(id) {
        return this._personas.get(id) || null;
    }

    async guardarPersona(persona) {
        this._personas.set(persona.id, persona);
        return persona;
    }
}

// Simula la consulta de Mongo: perfiles que piden alguna de las habilidades dadas, con un proyecto que hoy recibe
// postulaciones: publicado, con la búsqueda abierta y no vencida (en la base lo resuelve el populate con match;
// acá se usa la regla del dominio). También aplica los filtros de unidad, modalidad y texto
class PerfilRepositoryEnMemoria {
    constructor(proyectoRepository) {
        this._proyectoRepository = proyectoRepository;
        this.filtrosRecibidos = null;
    }

    async buscarPerfilesConAlgunaRequerida(habilidadIds, filtros = {}, ahora = new Date()) {
        this.filtrosRecibidos = filtros;
        const { unidadCompromiso, modalidad, texto } = filtros;
        const contiene = (valor) => !texto || valor?.toLowerCase().includes(texto.toLowerCase());
        const proyectos = await this._proyectoRepository.buscarTodosLosProyectos();
        return proyectos
            .filter((proyecto) => proyecto.aceptaPostulaciones(ahora))
            .filter((proyecto) => contiene(proyecto.titulo) || contiene(proyecto.descripcion))
            .flatMap((proyecto) => proyecto.perfiles)
            .filter((perfil) => perfil.habilidadesRequeridas.some((habilidad) => habilidadIds.includes(habilidad.id)))
            .filter((perfil) => !unidadCompromiso || perfil.unidadCompromiso === unidadCompromiso)
            .filter((perfil) => !modalidad || perfil.modalidadesColaboracion.includes(modalidad));
    }
}

describe("ProyectoService", () => {

    let proyectoRepository;
    let colectivoRepository;
    let personaColaboradoraRepository;
    let perfilRepository;
    let colectivoValido;
    let datosProyectoValido;
    let service;
    let postulacionRepository;

    beforeEach(async () => {
        proyectoRepository = new ProyectoRepositoryEnMemoria();
        colectivoRepository = new ColectivoRepositoryEnMemoria();
        personaColaboradoraRepository = new PersonaColaboradoraRepositoryEnMemoria();
        perfilRepository = new PerfilRepositoryEnMemoria(proyectoRepository);

        colectivoValido = new Colectivo({
            nombre: "Colectivo de prueba",
            descripcion: "Un colectivo de prueba",
            tipo: new TipoDeColectivo({ nombre: "ONG" }),
        });
        colectivoValido.id = "colectivo-1";
        await colectivoRepository.guardarColectivo(colectivoValido);

        datosProyectoValido = {
            titulo: "Mi proyecto",
            descripcion: "Una descripción",
            colectivoId: colectivoValido.id,
        };

        postulacionRepository = new SinPostulacionesRepository();
        service = new ProyectoService(
            proyectoRepository,
            colectivoRepository,
            personaColaboradoraRepository,
            perfilRepository,
            postulacionRepository,
        );
    });

    const crearPersona = async (id, datos = { nombre: "Ana", apellido: "Gómez" }) => {
        const persona = new PersonaColaboradora(datos);
        persona.id = id;
        await personaColaboradoraRepository.guardarPersona(persona);
        return persona;
    };

    describe("crearProyecto", () => {

        it("crea un proyecto, lo persiste con su id y lo agrega al colectivo", async () => {

            const proyecto = await service.crearProyecto(datosProyectoValido);

            expect(proyecto.id).toBe("proyecto-1");
            expect(proyecto.titulo).toBe(datosProyectoValido.titulo);
            expect(proyecto.colectivoId).toBe(colectivoValido.id);
            expect(proyecto.colectivoNombre).toBe("Colectivo de prueba");
            expect(proyecto.estado).toBe(EstadoProyecto.PUBLICADO);
            expect(await proyectoRepository.buscarProyectoPorId(proyecto.id)).toBeDefined();
            expect(colectivoValido.proyectos).toHaveLength(1);
        })

        it("crea el proyecto con los enlaces si se proveen", async () => {

            const proyecto = await service.crearProyecto({
                ...datosProyectoValido,
                enlaceSistemaEnFuncionamiento: "https://sistema.com",
                enlaceCodigoFuente: "https://github.com/equipo/proyecto",
            });

            expect(proyecto.enlaceSistemaEnFuncionamiento).toBe("https://sistema.com");
            expect(proyecto.enlaceCodigoFuente).toBe("https://github.com/equipo/proyecto");
        })

        it("crea el proyecto sin enlaces si no se proveen (quedan en null)", async () => {

            const proyecto = await service.crearProyecto(datosProyectoValido);

            expect(proyecto.enlaceSistemaEnFuncionamiento).toBeNull();
            expect(proyecto.enlaceCodigoFuente).toBeNull();
        })

        it("lanza NotFoundError si el colectivo no existe", async () => {

            await expect(service.crearProyecto({ ...datosProyectoValido, colectivoId: "no-existe" }))
                .rejects.toThrow(NotFoundError);

            await expect(service.crearProyecto({ ...datosProyectoValido, colectivoId: "no-existe" }))
                .rejects.toThrow("El colectivo con ID no-existe no existe");
        })

        it("no guarda nada si faltan el título o la descripción", async () => {

            await expect(service.crearProyecto({ ...datosProyectoValido, titulo: undefined }))
                .rejects.toThrow(UnprocessableEntityError);

            expect(await proyectoRepository.buscarTodosLosProyectos()).toEqual([]);
            expect(colectivoValido.proyectos).toHaveLength(0);
        })

    })

    describe("actualizarProyecto", () => {

        it("actualiza los datos y los enlaces de un proyecto existente y lo persiste", async () => {

            const proyecto = await service.crearProyecto(datosProyectoValido);

            const actualizado = await service.actualizarProyecto({ proyectoId: proyecto.id, colectivoId: colectivoValido.id }, {
                titulo: "Título nuevo",
                enlaceSistemaEnFuncionamiento: "https://sistema.com",
            });

            expect(actualizado.titulo).toBe("Título nuevo");
            expect(actualizado.enlaceSistemaEnFuncionamiento).toBe("https://sistema.com");
            expect((await proyectoRepository.buscarProyectoPorId(proyecto.id)).titulo).toBe("Título nuevo");
        })

        it("lanza UnprocessableEntityError si un enlace no es una URL válida", async () => {

            const proyecto = await service.crearProyecto(datosProyectoValido);

            await expect(service.actualizarProyecto({ proyectoId: proyecto.id, colectivoId: colectivoValido.id }, { enlaceCodigoFuente: "no-es-una-url" }))
                .rejects.toThrow(UnprocessableEntityError);
        })

        it("lanza error si el proyecto no existe", async () => {

            await expect(service.actualizarProyecto({ proyectoId: "no-existe", colectivoId: colectivoValido.id }, { titulo: "Nuevo" }))
                .rejects.toThrow("El proyecto con ID no-existe no existe");
        })

    })

    describe("cerrarProyecto", () => {

        it("cierra el proyecto y persiste el cambio", async () => {

            const proyecto = await service.crearProyecto(datosProyectoValido);

            const proyectoCerrado = await service.cerrarProyecto({ proyectoId: proyecto.id, colectivoId: colectivoValido.id });

            expect(proyectoCerrado.estado).toBe(EstadoProyecto.CERRADO);
            expect(proyectoCerrado.fechaCierre).toBeInstanceOf(Date);
            expect((await proyectoRepository.buscarProyectoPorId(proyecto.id)).estado).toBe(EstadoProyecto.CERRADO);
        })

        it("lanza ConflictError si el proyecto ya está cerrado", async () => {

            const proyecto = await service.crearProyecto(datosProyectoValido);
            await service.cerrarProyecto({ proyectoId: proyecto.id, colectivoId: colectivoValido.id });

            await expect(service.cerrarProyecto({ proyectoId: proyecto.id, colectivoId: colectivoValido.id })).rejects.toThrow(ConflictError);
        })

        it("lanza error si el proyecto no existe", async () => {

            await expect(service.cerrarProyecto({ proyectoId: "no-existe", colectivoId: colectivoValido.id })).rejects.toThrow("El proyecto con ID no-existe no existe");
        })

    })

    describe("listarProyectos", () => {

        it("devuelve una página vacía si no hay proyectos creados", async () => {

            const resultado = await service.listarProyectos({});

            expect(resultado.items).toEqual([]);
            expect(resultado.total).toBe(0);
            expect(resultado.totalPages).toBe(0);
        })

        it("pagina los proyectos creados según page y pageSize", async () => {

            await service.crearProyecto({ ...datosProyectoValido, titulo: "P0" });
            await service.crearProyecto({ ...datosProyectoValido, titulo: "P1" });
            await service.crearProyecto({ ...datosProyectoValido, titulo: "P2" });

            const primeraPagina = await service.listarProyectos({ page: 1, pageSize: 2 });

            expect(primeraPagina.items).toHaveLength(2);
            expect(primeraPagina.items[0].titulo).toBe("P0");
            expect(primeraPagina.total).toBe(3);
            expect(primeraPagina.totalPages).toBe(2);

            const segundaPagina = await service.listarProyectos({ page: 2, pageSize: 2 });

            expect(segundaPagina.items).toHaveLength(1);
        })

    })

    describe("obtenerProyecto", () => {

        it("devuelve el proyecto correspondiente", async () => {

            const proyecto = await service.crearProyecto(datosProyectoValido);

            const encontrado = await service.obtenerProyecto(proyecto.id);

            expect(encontrado.id).toBe(proyecto.id);
            expect(encontrado.titulo).toBe(datosProyectoValido.titulo);
        })

        it("lanza error si el proyecto no existe", async () => {

            await expect(service.obtenerProyecto("no-existe")).rejects.toThrow("El proyecto con ID no-existe no existe");
        })

    })

    describe("perfiles e hitos dentro del proyecto", () => {

        const habilidadReact = new Habilidad({ titulo: "Desarrollo Web React", codigo: "react", descripcion: "Uso de React" });

        const cargarPerfilEHito = async () => {
            const dto = await service.crearProyecto(datosProyectoValido);
            const proyecto = await proyectoRepository.buscarProyectoPorId(dto.id);
            const perfil = new Perfil({
                nombre: "Frontend",
                descripcion: "Interfaz web",
                unidadCompromiso: UnidadCompromiso.HORAS_MENSUALES,
                cantidadHoras: 5,
                modalidadesColaboracion: [ModalidadColaboracion.GRATUITA],
                limiteColaboraciones: 3,
                habilidadesRequeridas: [habilidadReact],
                habilidadesOpcionales: [],
                proyecto,
            });
            perfil.id = "perfil-1";
            proyecto.agregarPerfil(perfil);
            const hito = new Hito({ descripcion: "Primer avance", porcentajeConcrecion: 20, fecha: new Date("2026-05-01"), proyecto });
            hito.id = "hito-1";
            proyecto.agregarHito(hito);
            return proyecto;
        };

        it("un proyecto sin perfiles ni hitos los devuelve como listas vacías", async () => {
            const dto = await service.crearProyecto(datosProyectoValido);

            const obtenido = await service.obtenerProyecto(dto.id);

            expect(obtenido.perfiles).toEqual([]);
            expect(obtenido.hitos).toEqual([]);
        });

        it("los perfiles salen como datos planos, con habilidades y límite, sin repetir el proyecto", async () => {
            const proyecto = await cargarPerfilEHito();

            const { perfiles } = await service.obtenerProyecto(proyecto.id);

            expect(perfiles).toHaveLength(1);
            expect(perfiles[0]).not.toBeInstanceOf(Perfil);
            expect(perfiles[0].nombre).toBe("Frontend");
            expect(perfiles[0].limiteColaboraciones).toBe(3);
            expect(perfiles[0].habilidadesRequeridas).toEqual([{ codigo: "react", titulo: "Desarrollo Web React", descripcion: "Uso de React" }]);
            expect(perfiles[0]).not.toHaveProperty("proyectoId");
            expect(perfiles[0]).not.toHaveProperty("proyectoTitulo");
            expect(perfiles[0]).not.toHaveProperty("postulaciones");
        });

        it("los hitos salen como datos planos, sin repetir el proyecto", async () => {
            const proyecto = await cargarPerfilEHito();

            const { hitos } = await service.obtenerProyecto(proyecto.id);

            expect(hitos).toEqual([{ id: "hito-1", descripcion: "Primer avance", porcentajeConcrecion: 20, fecha: new Date("2026-05-01") }]);
        });
    });

    describe("titularidad: solo el colectivo dueño modifica", () => {

        const AJENO = "colectivo-ajeno";

        it("otro colectivo no puede actualizar el proyecto y no se guarda nada", async () => {
            const proyecto = await service.crearProyecto(datosProyectoValido);
            const guardarOriginal = proyectoRepository.guardarProyecto.bind(proyectoRepository);
            let guardados = 0;
            proyectoRepository.guardarProyecto = async (p) => { guardados++; return guardarOriginal(p); };

            await expect(service.actualizarProyecto({ proyectoId: proyecto.id, colectivoId: AJENO }, { titulo: "Robado" }))
                .rejects.toThrow(ForbiddenError);

            expect(guardados).toBe(0);
            expect((await service.obtenerProyecto(proyecto.id)).titulo).toBe(datosProyectoValido.titulo);
        });

        it("otro colectivo no puede cerrar el proyecto", async () => {
            const proyecto = await service.crearProyecto(datosProyectoValido);

            await expect(service.cerrarProyecto({ proyectoId: proyecto.id, colectivoId: AJENO })).rejects.toThrow(ForbiddenError);

            expect((await service.obtenerProyecto(proyecto.id)).estado).not.toBe("Cerrado");
        });

        it("sin indicar quién opera se rechaza con 403", async () => {
            const proyecto = await service.crearProyecto(datosProyectoValido);

            await expect(service.cerrarProyecto({ proyectoId: proyecto.id })).rejects.toThrow(ForbiddenError);
            await expect(service.actualizarProyecto({ proyectoId: proyecto.id }, { titulo: "X" })).rejects.toThrow(ForbiddenError);
        });

        it("si el proyecto no existe da 404 aunque quien opera sea cualquiera", async () => {
            await expect(service.cerrarProyecto({ proyectoId: "no-existe", colectivoId: AJENO })).rejects.toThrow(NotFoundError);
        });

        it("el 403 va antes que el 409: un colectivo ajeno no se entera del estado del proyecto", async () => {
            const proyecto = await service.crearProyecto(datosProyectoValido);
            await service.cerrarProyecto({ proyectoId: proyecto.id, colectivoId: colectivoValido.id });

            await expect(service.cerrarProyecto({ proyectoId: proyecto.id, colectivoId: AJENO })).rejects.toThrow(ForbiddenError);
        });
    });

    describe("quién ocupa cada perfil y qué pasa con las postulaciones", () => {

        const habilidadReact = new Habilidad({ titulo: "Desarrollo Web React", codigo: "react", descripcion: "Uso de React" });

        const crearConPerfiles = async () => {
            const dto = await service.crearProyecto(datosProyectoValido);
            const proyecto = await proyectoRepository.buscarProyectoPorId(dto.id);
            ["perfil-1", "perfil-2"].forEach((id, i) => {
                const perfil = new Perfil({
                    nombre: `Perfil ${i + 1}`, descripcion: "d", unidadCompromiso: UnidadCompromiso.HORAS_MENSUALES, cantidadHoras: 5,
                    modalidadesColaboracion: [ModalidadColaboracion.GRATUITA], habilidadesRequeridas: [habilidadReact], habilidadesOpcionales: [], proyecto,
                });
                perfil.id = id;
                proyecto.agregarPerfil(perfil);
            });
            return proyecto;
        };

        it("cada perfil trae sus ocupantes: la colaboración aceptada muestra a la persona con su nombre visible", async () => {
            const proyecto = await crearConPerfiles();
            postulacionRepository.buscarAceptadasDeProyecto = jest.fn(async () => [
                { perfilId: "perfil-1", esAnonima: false, personaColaboradora: { id: 7, nombreFantasia: "Lio", nombre: "Lionel", apellido: "Messi" } },
                { perfilId: "perfil-1", esAnonima: false, personaColaboradora: { id: 8, nombre: "Ada", apellido: "Lovelace" } },
            ]);

            const { perfiles } = await service.obtenerProyecto(proyecto.id);

            expect(postulacionRepository.buscarAceptadasDeProyecto).toHaveBeenCalledWith(proyecto.id);
            expect(perfiles[0].ocupantes).toEqual([
                { anonima: false, personaColaboradoraId: "7", nombre: "Lio" },
                { anonima: false, personaColaboradoraId: "8", nombre: "Ada Lovelace" },
            ]);
        });

        it("una colaboración anónima figura pero no dice quién la hace", async () => {
            const proyecto = await crearConPerfiles();
            postulacionRepository.buscarAceptadasDeProyecto = jest.fn(async () => [
                { perfilId: "perfil-1", esAnonima: true, personaColaboradora: { id: 7, nombreFantasia: "Lio", nombre: "Lionel", apellido: "Messi" } },
            ]);

            const { perfiles } = await service.obtenerProyecto(proyecto.id);

            expect(perfiles[0].ocupantes).toEqual([{ anonima: true }]);
            expect(JSON.stringify(perfiles)).not.toContain("Lio");
            expect(JSON.stringify(perfiles)).not.toContain("Messi");
        });

        it("los ocupantes quedan en su perfil y los perfiles sin nadie tienen lista vacía", async () => {
            const proyecto = await crearConPerfiles();
            postulacionRepository.buscarAceptadasDeProyecto = jest.fn(async () => [
                { perfilId: "perfil-2", esAnonima: false, personaColaboradora: { id: 9, nombre: "Grace", apellido: "Hopper" } },
            ]);

            const { perfiles } = await service.obtenerProyecto(proyecto.id);

            expect(perfiles[0].ocupantes).toEqual([]);
            expect(perfiles[1].ocupantes.map((o) => o.nombre)).toEqual(["Grace Hopper"]);
        });

        it("compara los ids como texto: un id numérico y uno de texto son el mismo perfil", async () => {
            const proyecto = await crearConPerfiles();
            proyecto.perfiles[0].id = 5;
            postulacionRepository.buscarAceptadasDeProyecto = jest.fn(async () => [
                { perfilId: "5", esAnonima: false, personaColaboradora: { id: 9, nombre: "Grace", apellido: "Hopper" } },
            ]);

            const { perfiles } = await service.obtenerProyecto(proyecto.id);

            expect(perfiles[0].ocupantes).toHaveLength(1);
        });

        it("el porcentaje finalizado es el mayor de los hitos activos", async () => {
            const proyecto = await crearConPerfiles();
            [30, 80, 50].forEach((p, i) => {
                const hito = new Hito({ descripcion: `Hito ${i}`, porcentajeConcrecion: p, proyecto });
                hito.id = `hito-${i}`;
                proyecto.agregarHito(hito);
            });
            proyecto.eliminarHito("hito-1");

            expect((await service.obtenerProyecto(proyecto.id)).porcentajeFinalizado).toBe(50);
        });

        it("un proyecto sin hitos tiene 0% finalizado", async () => {
            const dto = await service.crearProyecto(datosProyectoValido);

            expect(dto.porcentajeFinalizado).toBe(0);
        });

        it("al cerrar el proyecto se rechazan sus postulaciones pendientes", async () => {
            const dto = await service.crearProyecto(datosProyectoValido);
            postulacionRepository.rechazarPendientesDeProyecto = jest.fn(async () => 2);

            await service.cerrarProyecto({ proyectoId: dto.id, colectivoId: colectivoValido.id });

            expect(postulacionRepository.rechazarPendientesDeProyecto).toHaveBeenCalledWith(dto.id);
        });

        it("si quien cierra no es el dueño no se rechaza ninguna postulación", async () => {
            const dto = await service.crearProyecto(datosProyectoValido);
            postulacionRepository.rechazarPendientesDeProyecto = jest.fn(async () => 0);

            await expect(service.cerrarProyecto({ proyectoId: dto.id, colectivoId: "colectivo-ajeno" })).rejects.toThrow(ForbiddenError);

            expect(postulacionRepository.rechazarPendientesDeProyecto).not.toHaveBeenCalled();
        });
    });

    describe("buscarProyectosParaPersonaColaboradora", () => {

        const habilidadReact = new Habilidad({ titulo: "Desarrollo Web React", codigo: "react" });
        habilidadReact.id = "habilidad-react";
        const habilidadAngular = new Habilidad({ titulo: "Desarrollo Web Angular", codigo: "angular" });
        habilidadAngular.id = "habilidad-angular";
        const habilidadVue = new Habilidad({ titulo: "Desarrollo Web Vue", codigo: "vue" });
        habilidadVue.id = "habilidad-vue";

        let personaConReact;

        // Los perfiles se cargan directo sobre el proyecto guardado: acá solo se prueba la búsqueda
        const crearProyectoConPerfil = async (habilidadesRequeridas, habilidadesOpcionales = [], busqueda = { busquedaAbierta: true }) => {
            const dto = await service.crearProyecto(datosProyectoValido);
            const proyecto = await proyectoRepository.buscarProyectoPorId(dto.id);
            const perfil = new Perfil({
                nombre: "Frontend",
                descripcion: "Interfaz web",
                unidadCompromiso: UnidadCompromiso.HORAS_MENSUALES,
                cantidadHoras: 5,
                modalidadesColaboracion: [ModalidadColaboracion.GRATUITA],
                habilidadesRequeridas: [].concat(habilidadesRequeridas),
                habilidadesOpcionales,
                proyecto,
            });
            perfil.id = `perfil-${proyecto.id}`;
            proyecto.agregarPerfil(perfil);
            if (busqueda) proyecto.actualizarBusqueda(busqueda);
            return proyecto;
        };

        beforeEach(async () => {
            personaConReact = await crearPersona("persona-react", { nombre: "Ana", apellido: "Gómez", habilidades: [habilidadReact] });
        })

        it("devuelve los proyectos con perfiles compatibles con las habilidades de la persona", async () => {

            const proyectoReact = await crearProyectoConPerfil(habilidadReact);
            await crearProyectoConPerfil(habilidadAngular);

            const resultado = await service.buscarProyectosParaPersonaColaboradora(personaConReact.id);

            expect(resultado).toHaveLength(1);
            expect(resultado[0].id).toBe(proyectoReact.id);
            expect(resultado[0].colectivoNombre).toBe("Colectivo de prueba");
            expect(resultado[0].perfilesCompatibles).toHaveLength(1);
            expect(resultado[0].perfilesCompatibles[0].nombre).toBe("Frontend");
            expect(resultado[0].perfilesCompatibles[0]).not.toBeInstanceOf(Perfil);
            // el proyecto ya está en el resultado: el perfil no repite sus datos
            expect(resultado[0].perfilesCompatibles[0]).not.toHaveProperty("proyectoId");
            expect(resultado[0].perfilesCompatibles[0]).not.toHaveProperty("proyectoTitulo");
        })

        describe("solo recomienda proyectos que hoy reciben postulaciones", () => {

            it("no incluye los proyectos con la búsqueda cerrada", async () => {

                await crearProyectoConPerfil(habilidadReact, [], null);

                expect(await service.buscarProyectosParaPersonaColaboradora(personaConReact.id)).toEqual([]);
            })

            it("incluye los proyectos con la búsqueda abierta y sin fecha límite", async () => {

                const proyecto = await crearProyectoConPerfil(habilidadReact, [], { busquedaAbierta: true });

                const resultado = await service.buscarProyectosParaPersonaColaboradora(personaConReact.id);

                expect(resultado.map((r) => r.id)).toEqual([proyecto.id]);
                expect(resultado[0].busquedaAbiertaHasta).toBeNull();
            })

            it("incluye los proyectos con la búsqueda abierta hasta una fecha futura y la informa", async () => {

                const hasta = new Date(Date.now() + 24 * 60 * 60 * 1000);
                const proyecto = await crearProyectoConPerfil(habilidadReact, [], { busquedaAbierta: true, busquedaAbiertaHasta: hasta });

                const resultado = await service.buscarProyectosParaPersonaColaboradora(personaConReact.id);

                expect(resultado.map((r) => r.id)).toEqual([proyecto.id]);
                expect(resultado[0].busquedaAbiertaHasta).toEqual(hasta);
            })

            it("no incluye los proyectos cuya búsqueda ya venció", async () => {

                const proyecto = await crearProyectoConPerfil(habilidadReact);
                proyecto.busquedaAbiertaHasta = new Date(Date.now() - 1000);

                expect(await service.buscarProyectosParaPersonaColaboradora(personaConReact.id)).toEqual([]);
            })
        })

        it("no incluye los proyectos cerrados", async () => {

            const proyectoReact = await crearProyectoConPerfil(habilidadReact);
            await service.cerrarProyecto({ proyectoId: proyectoReact.id, colectivoId: colectivoValido.id });

            expect(await service.buscarProyectosParaPersonaColaboradora(personaConReact.id)).toEqual([]);
        })

        it("devuelve una lista vacía si no hay proyectos que encajen", async () => {

            await crearProyectoConPerfil(habilidadAngular);

            expect(await service.buscarProyectosParaPersonaColaboradora(personaConReact.id)).toEqual([]);
        })

        it("con alguna de las requeridas, devuelve el perfil con coincidencia PARCIAL y las habilidades que le faltan", async () => {

            const proyecto = await crearProyectoConPerfil([habilidadReact, habilidadAngular]);

            const resultado = await service.buscarProyectosParaPersonaColaboradora(personaConReact.id);

            expect(resultado.map((r) => r.id)).toEqual([proyecto.id]);
            expect(resultado[0].perfilesCompatibles[0]).toMatchObject({
                coincidencia: "PARCIAL",
                habilidadesFaltantes: [{ codigo: "angular", titulo: "Desarrollo Web Angular" }],
            });
        })

        it("con todas las requeridas, la coincidencia es TOTAL y no le falta ninguna", async () => {

            await crearProyectoConPerfil([habilidadReact, habilidadAngular]);
            const personaConAmbas = await crearPersona("persona-ambas", { nombre: "Beto", apellido: "Díaz", habilidades: [habilidadReact, habilidadAngular] });

            const [{ perfilesCompatibles: [perfil] }] = await service.buscarProyectosParaPersonaColaboradora(personaConAmbas.id);

            expect(perfil.coincidencia).toBe("TOTAL");
            expect(perfil.habilidadesFaltantes).toEqual([]);
        })

        it("informa los cupos de cada perfil: los disponibles descuentan las aceptadas, y null si no tiene límite", async () => {

            const conLimite = await crearProyectoConPerfil(habilidadReact);
            conLimite.perfiles[0].limiteColaboraciones = 3;
            const sinLimite = await crearProyectoConPerfil(habilidadReact);
            postulacionRepository.contarAceptadasPorPerfil = jest.fn(async () => new Map([[conLimite.perfiles[0].id, 2]]));

            const resultado = await service.buscarProyectosParaPersonaColaboradora(personaConReact.id);
            const perfilDe = (proyecto) => resultado.find((r) => r.id === proyecto.id).perfilesCompatibles[0];

            expect(postulacionRepository.contarAceptadasPorPerfil).toHaveBeenCalledWith(expect.arrayContaining([conLimite.perfiles[0].id, sinLimite.perfiles[0].id]));
            expect(perfilDe(conLimite)).toMatchObject({ cantidadAceptadas: 2, cuposDisponibles: 1, limiteColaboraciones: 3 });
            expect(perfilDe(sinLimite)).toMatchObject({ cantidadAceptadas: 0, cuposDisponibles: null });
        })

        it("ordena los proyectos de los más recientes a los más antiguos", async () => {

            const viejo = await crearProyectoConPerfil(habilidadReact);
            viejo.fechaAlta = new Date("2026-10-01");
            const nuevo = await crearProyectoConPerfil(habilidadReact);
            nuevo.fechaAlta = new Date("2026-11-01");
            const medio = await crearProyectoConPerfil(habilidadReact);
            medio.fechaAlta = new Date("2026-10-15");

            const resultado = await service.buscarProyectosParaPersonaColaboradora(personaConReact.id);

            expect(resultado.map((r) => r.id)).toEqual([nuevo.id, medio.id, viejo.id]);
        })

        it("dentro de un proyecto, primero los perfiles TOTAL y después los que tienen más opcionales en común", async () => {

            // El PARCIAL tiene una opcional en común y aun así queda último: la coincidencia pesa más que la afinidad
            const proyecto = await crearProyectoConPerfil([habilidadReact, habilidadAngular], [habilidadVue]);
            proyecto.perfiles[0].nombre = "Parcial con opcional";
            const agregarPerfil = (nombre, habilidadesOpcionales) => {
                const perfil = new Perfil({
                    nombre, descripcion: "Otro perfil", unidadCompromiso: UnidadCompromiso.HORAS_MENSUALES, cantidadHoras: 5,
                    modalidadesColaboracion: [ModalidadColaboracion.GRATUITA], habilidadesRequeridas: [habilidadReact], habilidadesOpcionales, proyecto,
                });
                perfil.id = `perfil-${nombre}`;
                proyecto.agregarPerfil(perfil);
            };
            agregarPerfil("Total sin opcional", []);
            agregarPerfil("Total con opcional", [habilidadVue]);
            const persona = await crearPersona("persona-vue", { nombre: "Beto", apellido: "Díaz", habilidades: [habilidadReact, habilidadVue] });

            const [{ perfilesCompatibles }] = await service.buscarProyectosParaPersonaColaboradora(persona.id);

            expect(perfilesCompatibles.map((p) => p.nombre)).toEqual(["Total con opcional", "Total sin opcional", "Parcial con opcional"]);
        })

        describe("filtros", () => {

            it("por habilidad: solo los perfiles que la piden, como requerida u opcional", async () => {

                await crearProyectoConPerfil(habilidadReact);
                const conOpcional = await crearProyectoConPerfil(habilidadReact, [habilidadAngular]);

                const resultado = await service.buscarProyectosParaPersonaColaboradora(personaConReact.id, { habilidad: "angular" });

                expect(resultado.map((r) => r.id)).toEqual([conOpcional.id]);
            })

            it("le pasa al repositorio el texto, la unidad de compromiso y la modalidad", async () => {

                const filtros = { texto: "mapa", unidadCompromiso: UnidadCompromiso.HORAS_MENSUALES, modalidad: ModalidadColaboracion.GRATUITA };

                await service.buscarProyectosParaPersonaColaboradora(personaConReact.id, { ...filtros, habilidad: "react" });

                expect(perfilRepository.filtrosRecibidos).toEqual(filtros);
            })

            it("un perfil que no ofrece la modalidad pedida no aparece", async () => {

                await crearProyectoConPerfil(habilidadReact);

                expect(await service.buscarProyectosParaPersonaColaboradora(personaConReact.id, { modalidad: ModalidadColaboracion.CON_INCENTIVO_ECONOMICO })).toEqual([]);
            })
        })

        it("lanza error si la persona colaboradora no existe", async () => {

            await expect(service.buscarProyectosParaPersonaColaboradora("no-existe"))
                .rejects.toThrow("La persona colaboradora con ID no-existe no existe");
        })

    })

    describe("búsqueda de colaboraciones (crear y actualizar)", () => {

        it("crea el proyecto con la búsqueda cerrada por defecto", async () => {

            const proyecto = await service.crearProyecto(datosProyectoValido);

            expect(proyecto.busquedaAbierta).toBe(false);
            expect(proyecto.busquedaAbiertaHasta).toBeNull();
            expect(proyecto.aceptaPostulaciones).toBe(false);
        })

        it("crea el proyecto con la búsqueda abierta y fecha límite", async () => {

            const proyecto = await service.crearProyecto({
                ...datosProyectoValido,
                busquedaAbierta: true,
                busquedaAbiertaHasta: "2099-12-31",
            });

            expect(proyecto.busquedaAbierta).toBe(true);
            expect(proyecto.busquedaAbiertaHasta).toBeInstanceOf(Date);
            expect(proyecto.aceptaPostulaciones).toBe(true);
        })

        it("no guarda nada si la fecha límite viene con la búsqueda cerrada", async () => {

            await expect(service.crearProyecto({ ...datosProyectoValido, busquedaAbierta: false, busquedaAbiertaHasta: "2099-12-31" }))
                .rejects.toThrow(UnprocessableEntityError);

            expect(await proyectoRepository.buscarTodosLosProyectos()).toEqual([]);
            expect(colectivoValido.proyectos).toHaveLength(0);
        })

        it("actualiza la búsqueda de un proyecto existente y la persiste", async () => {

            const proyecto = await service.crearProyecto(datosProyectoValido);

            const actualizado = await service.actualizarProyecto({ proyectoId: proyecto.id, colectivoId: colectivoValido.id }, { busquedaAbierta: true, busquedaAbiertaHasta: "2099-01-01" });

            expect(actualizado.busquedaAbierta).toBe(true);
            expect((await proyectoRepository.buscarProyectoPorId(proyecto.id)).busquedaAbierta).toBe(true);
        })

        it("si falla la validación de la búsqueda no se guarda el cambio de los datos", async () => {

            const proyecto = await service.crearProyecto(datosProyectoValido);
            const guardarOriginal = proyectoRepository.guardarProyecto.bind(proyectoRepository);
            let guardados = 0;
            proyectoRepository.guardarProyecto = async (p) => { guardados++; return guardarOriginal(p); };

            await expect(service.actualizarProyecto({ proyectoId: proyecto.id, colectivoId: colectivoValido.id }, { titulo: "Nuevo", busquedaAbierta: "si" }))
                .rejects.toThrow(UnprocessableEntityError);

            expect(guardados).toBe(0);
        })

        it("no permite abrir la búsqueda de un proyecto cerrado", async () => {

            const proyecto = await service.crearProyecto(datosProyectoValido);
            await service.cerrarProyecto({ proyectoId: proyecto.id, colectivoId: colectivoValido.id });

            await expect(service.actualizarProyecto({ proyectoId: proyecto.id, colectivoId: colectivoValido.id }, { busquedaAbierta: true }))
                .rejects.toThrow(ConflictError);
        })

        it("al cerrar el proyecto, la búsqueda queda cerrada", async () => {

            const proyecto = await service.crearProyecto({ ...datosProyectoValido, busquedaAbierta: true });

            const cerrado = await service.cerrarProyecto({ proyectoId: proyecto.id, colectivoId: colectivoValido.id });

            expect(cerrado.busquedaAbierta).toBe(false);
            expect(cerrado.aceptaPostulaciones).toBe(false);
        })
    })
})
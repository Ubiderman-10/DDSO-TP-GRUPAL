import { Proyecto, EstadoProyecto } from "../../domain/Proyecto.js";
import { Perfil, UnidadCompromiso, ModalidadColaboracion } from "../../domain/Perfil.js";
import { Hito } from "../../domain/Hito.js";
import { Habilidad } from "../../domain/Habilidad.js";
import { UnprocessableEntityError } from "../../errors/UnprocessableEntityError.js";
import { ConflictError } from "../../errors/ConflictError.js";
import { ForbiddenError } from "../../errors/ForbiddenError.js";
import mongoose from "mongoose";
import { NotFoundError } from "../../errors/NotFoundError.js";

describe("Dominio: Proyecto", () => {

    const colectivoFalso = { id: 1, nombre: "Colectivo Test" };

    const datosValidos = {
        titulo: "Mi proyecto",
        descripcion: "Una descripción",
        colectivo: colectivoFalso,
    };

    const habilidadReact = new Habilidad({ titulo: "Desarrollo Web React", codigo: "react", descripcion: "Uso de React" });
    const habilidadAngular = new Habilidad({ titulo: "Desarrollo Web Angular", codigo: "angular", descripcion: "Uso de Angular" });

    const crearPerfilValido = (proyecto, habilidadesRequeridas = [habilidadReact]) => new Perfil({
        nombre: "Tester",
        descripcion: "Testing E2E",
        unidadCompromiso: UnidadCompromiso.HORAS_MENSUALES,
        cantidadHoras: 5,
        modalidadesColaboracion: [ModalidadColaboracion.GRATUITA],
        habilidadesRequeridas,
        habilidadesOpcionales: [],
        proyecto,
    });

    describe("Constructor", () => {

        it("error si falta el titulo", () => {

            const { titulo, ...sinTitulo } = datosValidos;

            expect(() => new Proyecto(sinTitulo)).toThrow("El proyecto debe tener un titulo y una descripcion");
        })

        it.each([
            ["un número", 12345],
            ["un objeto", { a: 1 }],
            ["un texto en blanco", "   "],
        ])("error si el titulo es %s", (_nombre, titulo) => {
            expect(() => new Proyecto({ ...datosValidos, titulo })).toThrow("El proyecto debe tener un titulo y una descripcion");
        })

        it.each([
            ["un número", 12345],
            ["un objeto", { a: 1 }],
            ["un texto en blanco", "   "],
        ])("error si la descripcion es %s", (_nombre, descripcion) => {
            expect(() => new Proyecto({ ...datosValidos, descripcion })).toThrow("El proyecto debe tener un titulo y una descripcion");
        })

        it("error si falta la descripcion", () => {

            const { descripcion, ...sinDescripcion } = datosValidos;

            expect(() => new Proyecto(sinDescripcion)).toThrow("El proyecto debe tener un titulo y una descripcion");
        })

        it("error si falta el colectivo", () => {

            const { colectivo, ...sinColectivo } = datosValidos;

            expect(() => new Proyecto(sinColectivo)).toThrow("El proyecto debe tener un colectivo asignado");
        })

        it("crea un proyecto válido con estado PUBLICADO y todo inicializado vacío", () => {

            const proyecto = new Proyecto(datosValidos);

            expect(proyecto.titulo).toBe(datosValidos.titulo);
            expect(proyecto.descripcion).toBe(datosValidos.descripcion);
            expect(proyecto.colectivo).toBe(datosValidos.colectivo);
            expect(proyecto.estado).toBe(EstadoProyecto.PUBLICADO);
            expect(proyecto.fechaAlta).toBeInstanceOf(Date);
            expect(proyecto.fechaCierre).toBeNull();
            expect(proyecto.enlaceSistemaEnFuncionamiento).toBeNull();
            expect(proyecto.enlaceCodigoFuente).toBeNull();
            expect(proyecto.perfiles).toEqual([]);
            expect(proyecto.hitos).toEqual([]);
        })

    })

    describe("Clases de error utilizadas (nuevo desde el refactor de manejo de errores)", () => {

        it("las validaciones del constructor lanzan UnprocessableEntityError", () => {

            const { titulo, ...sinTitulo } = datosValidos;

            expect(() => new Proyecto(sinTitulo)).toThrow(UnprocessableEntityError);
        })

        it("cerrar un proyecto ya cerrado lanza ConflictError", () => {

            const proyecto = new Proyecto(datosValidos);
            proyecto.cerrarProyecto();

            expect(() => proyecto.cerrarProyecto()).toThrow(ConflictError);
        })

        it("buscar un perfil o hito inexistente lanza NotFoundError", () => {

            const proyecto = new Proyecto(datosValidos);

            expect(() => proyecto.buscarPerfil(999)).toThrow(NotFoundError);
            expect(() => proyecto.buscarHito(999)).toThrow(NotFoundError);
        })

    })

    describe("Cerrar proyecto", () => {

        it("cierra un proyecto publicado y setea fechaCierre", () => {

            const proyecto = new Proyecto(datosValidos);
            proyecto.cerrarProyecto();

            expect(proyecto.estado).toBe(EstadoProyecto.CERRADO);
            expect(proyecto.fechaCierre).toBeInstanceOf(Date);
        })

        it("lanza error si el proyecto ya estaba cerrado", () => {

            const proyecto = new Proyecto(datosValidos);
            proyecto.cerrarProyecto();

            expect(() => proyecto.cerrarProyecto()).toThrow("El proyecto ya está cerrado");
        })

    })

    describe("actualizarDatos", () => {

        it("actualiza ambos enlaces cuando son válidos", () => {

            const proyecto = new Proyecto(datosValidos);

            proyecto.actualizarDatos({
                enlaceSistemaEnFuncionamiento: "https://sistema.com",
                enlaceCodigoFuente: "https://github.com/equipo/proyecto",
            });

            expect(proyecto.enlaceSistemaEnFuncionamiento).toBe("https://sistema.com");
            expect(proyecto.enlaceCodigoFuente).toBe("https://github.com/equipo/proyecto");
        })

        it("permite actualizar solo uno de los dos enlaces, sin tocar el otro", () => {

            const proyecto = new Proyecto(datosValidos);

            proyecto.actualizarDatos({ enlaceSistemaEnFuncionamiento: "https://sistema.com" });

            expect(proyecto.enlaceSistemaEnFuncionamiento).toBe("https://sistema.com");
            expect(proyecto.enlaceCodigoFuente).toBeNull();
        })

        it("null borra un enlace sin tocar el otro", () => {
            const proyecto = new Proyecto(datosValidos);
            proyecto.actualizarDatos({ enlaceSistemaEnFuncionamiento: "https://sistema.com", enlaceCodigoFuente: "https://github.com/x/y" });

            proyecto.actualizarDatos({ enlaceCodigoFuente: null });

            expect(proyecto.enlaceCodigoFuente).toBeNull();
            expect(proyecto.enlaceSistemaEnFuncionamiento).toBe("https://sistema.com");
        });

        it("null no se acepta como título ni como descripción", () => {
            const proyecto = new Proyecto(datosValidos);

            expect(() => proyecto.actualizarDatos({ titulo: null })).toThrow(UnprocessableEntityError);
            expect(() => proyecto.actualizarDatos({ descripcion: null })).toThrow(UnprocessableEntityError);
        });

        it("lanza error si enlaceSistemaEnFuncionamiento es inválido", () => {

            const proyecto = new Proyecto(datosValidos);

            expect(() => proyecto.actualizarDatos({ enlaceSistemaEnFuncionamiento: "" }))
                .toThrow("El enlace al sistema en funcionamiento debe ser un texto válido");
        })

        it("lanza error si enlaceCodigoFuente es inválido", () => {

            const proyecto = new Proyecto(datosValidos);

            expect(() => proyecto.actualizarDatos({ enlaceCodigoFuente: 123 }))
                .toThrow("El enlace al código fuente debe ser un texto válido");
        })

        it("actualiza titulo, descripcion y enlaces en una sola llamada, sin espacios sobrantes", () => {

            const proyecto = new Proyecto(datosValidos);

            proyecto.actualizarDatos({
                titulo: "  Nuevo titulo  ",
                descripcion: " Nueva descripcion ",
                enlaceCodigoFuente: " https://github.com/equipo/proyecto ",
            });

            expect(proyecto.titulo).toBe("Nuevo titulo");
            expect(proyecto.descripcion).toBe("Nueva descripcion");
            expect(proyecto.enlaceCodigoFuente).toBe("https://github.com/equipo/proyecto");
        })

        it("sin campos definidos no cambia nada", () => {

            const proyecto = new Proyecto(datosValidos);

            proyecto.actualizarDatos({});

            expect(proyecto.titulo).toBe(datosValidos.titulo);
            expect(proyecto.enlaceCodigoFuente).toBeNull();
        })

        it("lanza UnprocessableEntityError si el titulo o la descripcion son vacíos", () => {

            const proyecto = new Proyecto(datosValidos);

            expect(() => proyecto.actualizarDatos({ titulo: "   " })).toThrow(UnprocessableEntityError);
            expect(() => proyecto.actualizarDatos({ descripcion: "" })).toThrow(UnprocessableEntityError);
        })

        it("si un dato es inválido no modifica ninguno de los otros", () => {

            const proyecto = new Proyecto(datosValidos);

            expect(() => proyecto.actualizarDatos({ titulo: "Titulo nuevo", enlaceCodigoFuente: 123 })).toThrow(UnprocessableEntityError);

            expect(proyecto.titulo).toBe(datosValidos.titulo);
            expect(proyecto.enlaceCodigoFuente).toBeNull();
        })

    })

    describe("Perfiles", () => {

        it("agregarPerfil agrega un perfil a la lista", () => {

            const proyecto = new Proyecto(datosValidos);
            const perfil = crearPerfilValido(proyecto);

            proyecto.agregarPerfil(perfil);

            expect(proyecto.perfiles).toContain(perfil);
        })

        it("buscarPerfil encuentra el perfil por id", () => {

            const proyecto = new Proyecto(datosValidos);
            const perfil = crearPerfilValido(proyecto);
            perfil.id = 1;
            proyecto.agregarPerfil(perfil);

            expect(proyecto.buscarPerfil(1)).toBe(perfil);
        })

        it("buscarPerfil lanza error si no existe", () => {

            const proyecto = new Proyecto(datosValidos);

            expect(() => proyecto.buscarPerfil(999)).toThrow("El perfil con ID 999 no existe en este proyecto");
        })

        it("eliminarPerfil lo saca de la lista", () => {

            const proyecto = new Proyecto(datosValidos);
            const perfil = crearPerfilValido(proyecto);
            perfil.id = 1;
            proyecto.agregarPerfil(perfil);

            proyecto.eliminarPerfil(1);

            expect(proyecto.perfiles).not.toContain(perfil);
        })

    })

    describe("Hitos", () => {

        it("agregarHito agrega un hito a la lista", () => {

            const proyecto = new Proyecto(datosValidos);
            const hito = new Hito({ descripcion: "Avance inicial", porcentajeConcrecion: 10, proyecto });

            proyecto.agregarHito(hito);

            expect(proyecto.hitos).toContain(hito);
        })

        it("buscarHito lanza error si no existe", () => {

            const proyecto = new Proyecto(datosValidos);

            expect(() => proyecto.buscarHito(999)).toThrow("El hito con ID 999 no existe en este proyecto");
        })

        it("eliminarHito es una baja lógica: deja de verse pero sigue guardado", () => {

            const proyecto = new Proyecto(datosValidos);
            const hito = new Hito({ descripcion: "Avance inicial", porcentajeConcrecion: 10, proyecto });
            hito.id = 1;
            proyecto.agregarHito(hito);

            proyecto.eliminarHito(1);

            expect(hito.eliminado).toBe(true);
            expect(proyecto.hitos).toContain(hito);
            expect(proyecto.hitosActivos()).not.toContain(hito);
        })

        it("un hito eliminado ya no se puede buscar ni eliminar de nuevo", () => {

            const proyecto = new Proyecto(datosValidos);
            const hito = new Hito({ descripcion: "Avance inicial", porcentajeConcrecion: 10, proyecto });
            hito.id = 1;
            proyecto.agregarHito(hito);
            proyecto.eliminarHito(1);

            expect(() => proyecto.buscarHito(1)).toThrow(NotFoundError);
            expect(() => proyecto.eliminarHito(1)).toThrow(NotFoundError);
        })

        it("hitosActivos deja afuera solo los eliminados y conserva el orden", () => {

            const proyecto = new Proyecto(datosValidos);
            const [a, b, c] = [1, 2, 3].map((n) => { const h = new Hito({ descripcion: `Hito ${n}`, porcentajeConcrecion: n * 10, proyecto }); h.id = n; proyecto.agregarHito(h); return h; });
            proyecto.eliminarHito(2);

            expect(proyecto.hitosActivos()).toEqual([a, c]);
            expect(b.eliminado).toBe(true);
        })

        it("un hito nuevo arranca sin estar eliminado", () => {
            const proyecto = new Proyecto(datosValidos);

            expect(new Hito({ descripcion: "Avance", porcentajeConcrecion: 10, proyecto }).eliminado).toBe(false);
        })

        it("agregarHito devuelve el hito que quedó en la lista", () => {

            const proyecto = new Proyecto(datosValidos);
            const hito = new Hito({ descripcion: "Avance inicial", porcentajeConcrecion: 10, proyecto });

            expect(proyecto.agregarHito(hito)).toBe(hito);
        })

        it.each([
            ["descripcion", { descripcion: null }],
            ["porcentajeConcrecion", { porcentajeConcrecion: null }],
            ["fecha", { fecha: null }],
        ])("editarHito rechaza un null en %s (no lo ignora) y deja el hito como estaba", (_campo, cambios) => {
            const proyecto = new Proyecto(datosValidos);
            const hito = new Hito({ descripcion: "Avance inicial", porcentajeConcrecion: 10, fecha: new Date("2026-01-01"), proyecto });
            hito.id = 1;
            proyecto.agregarHito(hito);

            expect(() => proyecto.editarHito(1, cambios)).toThrow(UnprocessableEntityError);

            expect(hito.descripcion).toBe("Avance inicial");
            expect(hito.porcentajeConcrecion).toBe(10);
            expect(hito.fecha.toISOString()).toBe("2026-01-01T00:00:00.000Z");
        })

        it("editarHito cambia solo los campos enviados", () => {

            const proyecto = new Proyecto(datosValidos);
            const hito = new Hito({ descripcion: "Avance inicial", porcentajeConcrecion: 10, fecha: new Date("2026-01-01"), proyecto });
            hito.id = 1;
            proyecto.agregarHito(hito);

            proyecto.editarHito(1, { porcentajeConcrecion: 40 });

            expect(hito.porcentajeConcrecion).toBe(40);
            expect(hito.descripcion).toBe("Avance inicial");
            expect(hito.fecha.toISOString()).toBe("2026-01-01T00:00:00.000Z");
        })

        it("en un proyecto cerrado no se pueden editar ni eliminar hitos", () => {

            const proyecto = new Proyecto(datosValidos);
            const hito = new Hito({ descripcion: "Avance inicial", porcentajeConcrecion: 10, proyecto });
            hito.id = 1;
            proyecto.agregarHito(hito);
            proyecto.cerrarProyecto();

            expect(() => proyecto.editarHito(1, { porcentajeConcrecion: 40 })).toThrow(ConflictError);
            expect(() => proyecto.eliminarHito(1)).toThrow("No se puede eliminar un hito de un proyecto cerrado");
            expect(proyecto.hitos).toContain(hito);
        })

    })

    describe("Reglas de proyecto cerrado", () => {

        it("no permite agregar un perfil", () => {

            const proyecto = new Proyecto(datosValidos);
            const perfil = crearPerfilValido(proyecto);
            proyecto.cerrarProyecto();

            expect(() => proyecto.agregarPerfil(perfil)).toThrow(ConflictError);
        })

        it("no permite agregar un hito", () => {

            const proyecto = new Proyecto(datosValidos);
            const hito = new Hito({ descripcion: "Avance", porcentajeConcrecion: 10, proyecto });
            proyecto.cerrarProyecto();

            expect(() => proyecto.agregarHito(hito)).toThrow(ConflictError);
        })

        it("no permite editar un hito existente", () => {

            const proyecto = new Proyecto(datosValidos);
            const hito = new Hito({ descripcion: "Avance", porcentajeConcrecion: 10, proyecto });
            hito.id = "h1";
            proyecto.agregarHito(hito);
            proyecto.cerrarProyecto();

            expect(() => proyecto.editarHito("h1", { porcentajeConcrecion: 50 })).toThrow(ConflictError);
            expect(hito.porcentajeConcrecion).toBe(10);
        })

        it("sí permite seguir editando título, descripción y enlaces (el enunciado solo prohíbe anotar personas)", () => {

            const proyecto = new Proyecto(datosValidos);
            proyecto.cerrarProyecto();

            expect(() => proyecto.actualizarDatos({ titulo: "Titulo final" })).not.toThrow();
            expect(() => proyecto.actualizarDatos({ enlaceCodigoFuente: "https://github.com/equipo/final" })).not.toThrow();
        })

    })

    describe("Búsqueda de colaboraciones", () => {

        const enDias = (dias) => new Date(Date.now() + dias * 24 * 60 * 60 * 1000);

        it("un proyecto nuevo arranca con la búsqueda cerrada y sin fecha límite", () => {
            const proyecto = new Proyecto(datosValidos);

            expect(proyecto.busquedaAbierta).toBe(false);
            expect(proyecto.busquedaAbiertaHasta).toBeNull();
        })

        it("abre la búsqueda sin fecha límite", () => {
            const proyecto = new Proyecto(datosValidos);
            proyecto.actualizarBusqueda({ busquedaAbierta: true });

            expect(proyecto.busquedaAbierta).toBe(true);
            expect(proyecto.busquedaAbiertaHasta).toBeNull();
        })

        it("abre la búsqueda con fecha límite, aceptando Date o texto con fecha", () => {
            const proyecto = new Proyecto(datosValidos);
            proyecto.actualizarBusqueda({ busquedaAbierta: true, busquedaAbiertaHasta: "2030-12-31" });

            expect(proyecto.busquedaAbiertaHasta).toBeInstanceOf(Date);
            expect(proyecto.busquedaAbiertaHasta.toISOString().startsWith("2030-12-31")).toBe(true);
        })

        it("error si busquedaAbierta no es un booleano", () => {
            const proyecto = new Proyecto(datosValidos);

            expect(() => proyecto.actualizarBusqueda({ busquedaAbierta: "true" })).toThrow(UnprocessableEntityError);
            expect(() => proyecto.actualizarBusqueda({ busquedaAbierta: 1 })).toThrow("El valor de busquedaAbierta debe ser un booleano true o false");
        })

        it("error si la fecha límite no es una fecha válida", () => {
            const proyecto = new Proyecto(datosValidos);

            expect(() => proyecto.actualizarBusqueda({ busquedaAbierta: true, busquedaAbiertaHasta: "mañana" })).toThrow("La fecha límite de la búsqueda no es válida");
            expect(() => proyecto.actualizarBusqueda({ busquedaAbierta: true, busquedaAbiertaHasta: 12345 })).toThrow(UnprocessableEntityError);
        })

        it("error si la fecha límite es anterior a hoy, y no cambia nada", () => {
            const proyecto = new Proyecto(datosValidos);
            const ayer = enDias(-1);

            expect(() => proyecto.actualizarBusqueda({ busquedaAbierta: true, busquedaAbiertaHasta: ayer }))
                .toThrow("La fecha límite de la búsqueda no puede ser anterior a hoy");
            expect(() => proyecto.actualizarBusqueda({ busquedaAbierta: true, busquedaAbiertaHasta: ayer.toISOString() }))
                .toThrow(UnprocessableEntityError);
            expect(proyecto.busquedaAbierta).toBe(false);
            expect(proyecto.busquedaAbiertaHasta).toBeNull();
        })

        it("acepta como fecha límite el día de hoy (también como texto sin hora)", () => {
            const proyecto = new Proyecto(datosValidos);
            const hoy = new Date().toISOString().slice(0, 10);

            expect(() => proyecto.actualizarBusqueda({ busquedaAbierta: true, busquedaAbiertaHasta: hoy })).not.toThrow();
        })

        it("editar otros datos de un proyecto cuya fecha límite ya venció no la vuelve a validar", () => {
            const proyecto = new Proyecto(datosValidos);
            proyecto.busquedaAbierta = true;
            proyecto.busquedaAbiertaHasta = enDias(-3);

            expect(() => proyecto.actualizarBusqueda({ busquedaAbierta: true })).not.toThrow();
            expect(proyecto.busquedaVencida()).toBe(true);
        })

        it("error si se indica fecha límite con la búsqueda cerrada", () => {
            const proyecto = new Proyecto(datosValidos);

            expect(() => proyecto.actualizarBusqueda({ busquedaAbierta: false, busquedaAbiertaHasta: enDias(5) }))
                .toThrow("No se puede indicar una fecha límite si la búsqueda de colaboraciones no está abierta");
            expect(() => proyecto.actualizarBusqueda({ busquedaAbiertaHasta: enDias(5) }))
                .toThrow(UnprocessableEntityError);
        })

        it("un cambio inválido no deja el proyecto a medio modificar", () => {
            const proyecto = new Proyecto(datosValidos);

            expect(() => proyecto.actualizarBusqueda({ busquedaAbierta: true, busquedaAbiertaHasta: "mañana" })).toThrow();

            expect(proyecto.busquedaAbierta).toBe(false);
            expect(proyecto.busquedaAbiertaHasta).toBeNull();
        })

        it("sin datos en el cambio no modifica nada", () => {
            const proyecto = new Proyecto(datosValidos);
            const hasta = enDias(5);
            proyecto.actualizarBusqueda({ busquedaAbierta: true, busquedaAbiertaHasta: hasta });

            proyecto.actualizarBusqueda({});
            proyecto.actualizarBusqueda();

            expect(proyecto.busquedaAbierta).toBe(true);
            expect(proyecto.busquedaAbiertaHasta).toEqual(hasta);
        })

        it("null en la fecha límite la borra y la búsqueda sigue abierta", () => {
            const proyecto = new Proyecto(datosValidos);
            proyecto.actualizarBusqueda({ busquedaAbierta: true, busquedaAbiertaHasta: enDias(5) });

            proyecto.actualizarBusqueda({ busquedaAbiertaHasta: null });

            expect(proyecto.busquedaAbierta).toBe(true);
            expect(proyecto.busquedaAbiertaHasta).toBeNull();
        })

        it("cerrar la búsqueda sin indicar fecha descarta la fecha límite anterior", () => {
            const proyecto = new Proyecto(datosValidos);
            proyecto.actualizarBusqueda({ busquedaAbierta: true, busquedaAbiertaHasta: enDias(5) });

            proyecto.actualizarBusqueda({ busquedaAbierta: false });

            expect(proyecto.busquedaAbierta).toBe(false);
            expect(proyecto.busquedaAbiertaHasta).toBeNull();
        })

        it("no se puede abrir la búsqueda de un proyecto cerrado", () => {
            const proyecto = new Proyecto(datosValidos);
            proyecto.cerrarProyecto();

            expect(() => proyecto.actualizarBusqueda({ busquedaAbierta: true })).toThrow(ConflictError);
            expect(proyecto.busquedaAbierta).toBe(false);
        })

        it("cerrar el proyecto cierra la búsqueda y borra la fecha límite", () => {
            const proyecto = new Proyecto(datosValidos);
            proyecto.actualizarBusqueda({ busquedaAbierta: true, busquedaAbiertaHasta: enDias(5) });

            proyecto.cerrarProyecto();

            expect(proyecto.busquedaAbierta).toBe(false);
            expect(proyecto.busquedaAbiertaHasta).toBeNull();
        })

        describe("aceptaPostulaciones / validarQueAceptaPostulaciones", () => {

            it("acepta con la búsqueda abierta y sin fecha límite", () => {
                const proyecto = new Proyecto(datosValidos);
                proyecto.actualizarBusqueda({ busquedaAbierta: true });

                expect(proyecto.aceptaPostulaciones()).toBe(true);
                expect(() => proyecto.validarQueAceptaPostulaciones()).not.toThrow();
            })

            it("acepta con la búsqueda abierta y la fecha límite en el futuro", () => {
                const proyecto = new Proyecto(datosValidos);
                proyecto.actualizarBusqueda({ busquedaAbierta: true, busquedaAbiertaHasta: enDias(1) });

                expect(proyecto.aceptaPostulaciones()).toBe(true);
            })

            it("no acepta con la búsqueda cerrada", () => {
                const proyecto = new Proyecto(datosValidos);

                expect(proyecto.aceptaPostulaciones()).toBe(false);
                expect(() => proyecto.validarQueAceptaPostulaciones()).toThrow("La búsqueda de colaboraciones de este proyecto no está abierta");
                expect(() => proyecto.validarQueAceptaPostulaciones()).toThrow(ConflictError);
            })

            it("no acepta si la fecha límite ya pasó", () => {
                const proyecto = new Proyecto(datosValidos);
                proyecto.actualizarBusqueda({ busquedaAbierta: true, busquedaAbiertaHasta: enDias(1) });
                const pasadoMañana = enDias(2);

                expect(proyecto.aceptaPostulaciones(pasadoMañana)).toBe(false);
                expect(proyecto.busquedaVencida(pasadoMañana)).toBe(true);
                expect(() => proyecto.validarQueAceptaPostulaciones(pasadoMañana)).toThrow("La búsqueda de colaboraciones de este proyecto ya venció");
            })

            it("acepta justo en el instante de la fecha límite", () => {
                const proyecto = new Proyecto(datosValidos);
                const limite = enDias(1);
                proyecto.actualizarBusqueda({ busquedaAbierta: true, busquedaAbiertaHasta: limite });

                expect(proyecto.aceptaPostulaciones(limite)).toBe(true);
            })

            it("no acepta si el proyecto está cerrado, aunque la búsqueda siga marcada como abierta", () => {
                const proyecto = new Proyecto(datosValidos);
                proyecto.busquedaAbierta = true;
                proyecto.estado = EstadoProyecto.CERRADO;

                expect(proyecto.aceptaPostulaciones()).toBe(false);
                expect(() => proyecto.validarQueAceptaPostulaciones()).toThrow("No se pueden registrar postulaciones en un proyecto cerrado");
            })
        })
    })

    describe("validarQueEsDelColectivo", () => {

        const colectivoDe = (id) => ({ id });

        it("deja pasar al colectivo dueño, sin importar si el id viene como número o como texto", () => {
            const proyecto = new Proyecto({ ...datosValidos, colectivo: colectivoDe(1) });

            expect(() => proyecto.validarQueEsDelColectivo(1)).not.toThrow();
            expect(() => proyecto.validarQueEsDelColectivo("1")).not.toThrow();
        })

        it("rechaza a otro colectivo con un 403", () => {
            const proyecto = new Proyecto({ ...datosValidos, colectivo: colectivoDe(1) });

            expect(() => proyecto.validarQueEsDelColectivo(2)).toThrow(ForbiddenError);
            expect(() => proyecto.validarQueEsDelColectivo(2)).toThrow("Solo el colectivo dueño del proyecto puede realizar esta acción");
        })

        it("rechaza si no se indica quién opera", () => {
            const proyecto = new Proyecto({ ...datosValidos, colectivo: colectivoDe(1) });

            expect(() => proyecto.validarQueEsDelColectivo(undefined)).toThrow(ForbiddenError);
            expect(() => proyecto.validarQueEsDelColectivo(null)).toThrow(ForbiddenError);
        })

        it("rechaza a cualquiera si el proyecto no tiene colectivo, aunque no se indique quién opera", () => {
            const proyecto = new Proyecto({ ...datosValidos, colectivo: colectivoDe(1) });
            proyecto.colectivo = undefined;

            expect(() => proyecto.validarQueEsDelColectivo(undefined)).toThrow(ForbiddenError);
            expect(() => proyecto.validarQueEsDelColectivo(1)).toThrow(ForbiddenError);
        })

        it("funciona cuando el colectivo es un ObjectId suelto (sin poblar)", () => {
            const duenio = new mongoose.Types.ObjectId();
            const proyecto = new Proyecto({ ...datosValidos, colectivo: colectivoDe(1) });
            proyecto.colectivo = duenio;

            expect(() => proyecto.validarQueEsDelColectivo(duenio.toString())).not.toThrow();
            expect(() => proyecto.validarQueEsDelColectivo(new mongoose.Types.ObjectId().toString())).toThrow(ForbiddenError);
        })

        it("funciona cuando el colectivo viene poblado (un documento con _id)", () => {
            const duenio = new mongoose.Types.ObjectId();
            const proyecto = new Proyecto({ ...datosValidos, colectivo: colectivoDe(1) });
            proyecto.colectivo = { _id: duenio, id: duenio.toString(), nombre: "Colectivo" };

            expect(() => proyecto.validarQueEsDelColectivo(duenio.toString())).not.toThrow();
            expect(() => proyecto.validarQueEsDelColectivo(new mongoose.Types.ObjectId().toString())).toThrow(ForbiddenError);
        })
    })

    describe("porcentajeFinalizado", () => {

        const conHitos = (...porcentajes) => {
            const proyecto = new Proyecto(datosValidos);
            porcentajes.forEach((p, i) => {
                const hito = new Hito({ descripcion: `Hito ${i + 1}`, porcentajeConcrecion: p, proyecto });
                hito.id = i + 1;
                proyecto.agregarHito(hito);
            });
            return proyecto;
        };

        it("sin hitos es 0", () => {
            expect(new Proyecto(datosValidos).porcentajeFinalizado()).toBe(0);
        })

        it("es el mayor porcentaje entre los hitos, no el primero ni el último", () => {
            expect(conHitos(20, 80, 50).porcentajeFinalizado()).toBe(80);
        })

        it("no cuenta los hitos eliminados", () => {
            const proyecto = conHitos(20, 90);
            proyecto.eliminarHito(2);

            expect(proyecto.porcentajeFinalizado()).toBe(20);
        })

        it("si se eliminan todos los hitos vuelve a 0", () => {
            const proyecto = conHitos(40);
            proyecto.eliminarHito(1);

            expect(proyecto.porcentajeFinalizado()).toBe(0);
        })
    })
})
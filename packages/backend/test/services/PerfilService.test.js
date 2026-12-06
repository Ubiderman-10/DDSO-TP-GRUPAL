import { jest } from "@jest/globals";
import { PerfilService } from "../../services/Perfil.service.js";
import { Perfil, UnidadCompromiso, ModalidadColaboracion } from "../../domain/Perfil.js";
import { Proyecto } from "../../domain/Proyecto.js";
import { Habilidad } from "../../domain/Habilidad.js";
import { NotFoundError } from "../../errors/NotFoundError.js";
import { ConflictError } from "../../errors/ConflictError.js";
import { ForbiddenError } from "../../errors/ForbiddenError.js";
import { UnprocessableEntityError } from "../../errors/UnprocessableEntityError.js";

describe("PerfilService", () => {

    const habilidadReact = new Habilidad({ titulo: "Desarrollo Web React", codigo: "react" });
    const habilidadCypress = new Habilidad({ titulo: "Testing E2E con Cypress", codigo: "cypress" });
    const catalogo = { react: habilidadReact, cypress: habilidadCypress };

    const datosPerfil = {
        nombre: "Tester",
        descripcion: "Testing E2E",
        unidadCompromiso: UnidadCompromiso.HORAS_MENSUALES,
        cantidadHoras: 5,
        modalidadesColaboracion: [ModalidadColaboracion.GRATUITA],
    };

    let proyecto;
    let perfilRepository;
    let proyectoRepository;
    let habilidadRepository;
    let service;
    let postulacionRepository;

    const crearPerfilExistente = () => {
        const perfil = new Perfil({ ...datosPerfil, habilidadesRequeridas: [habilidadReact], habilidadesOpcionales: [], proyecto });
        perfil.id = "perfil-1";
        return perfil;
    };

    beforeEach(() => {
        proyecto = new Proyecto({ titulo: "Mi proyecto", descripcion: "Una descripción", colectivo: { id: 1 } });
        proyecto.id = "proyecto-1";

        // Los repositorios reales usan MongoDB: en los tests de servicio se reemplazan por mocks
        perfilRepository = {
            // simula que la base asigna el id al guardar
            guardarPerfil: jest.fn(async (perfil) => {
                perfil.id ??= "perfil-nuevo";
                return perfil;
            }),
            buscarPerfilDeProyecto: jest.fn(async () => null),
            listarPerfilesPorProyecto: jest.fn(async () => []),
            softDelete: jest.fn(async (id) => ({ id })),
        };
        proyectoRepository = { buscarProyectoPorId: jest.fn(async () => proyecto) };
        habilidadRepository = { buscarHabilidadPorCodigo: jest.fn(async (codigo) => catalogo[codigo] ?? null) };

        postulacionRepository = { contarAceptadasDePerfil: jest.fn(async () => 0), rechazarPendientesDePerfil: jest.fn(async () => 0) };
        service = new PerfilService(perfilRepository, proyectoRepository, habilidadRepository, postulacionRepository);
    });

    describe("toDTO", () => {

        it("muestra las habilidades con código, título y descripción", () => {
            const habilidadAngular = new Habilidad({ titulo: "Desarrollo Web Angular", codigo: "angular", descripcion: "Uso de Angular" });
            const perfil = new Perfil({ ...datosPerfil, habilidadesRequeridas: [new Habilidad({ titulo: "Desarrollo Web React", codigo: "react", descripcion: "Uso de React" })], habilidadesOpcionales: [habilidadAngular], proyecto });

            const dto = PerfilService.toDTO(perfil);

            expect(dto.habilidadesRequeridas).toEqual([{ codigo: "react", titulo: "Desarrollo Web React", descripcion: "Uso de React" }]);
            expect(dto.habilidadesOpcionales).toEqual([{ codigo: "angular", titulo: "Desarrollo Web Angular", descripcion: "Uso de Angular" }]);
        });

        it("incluye el límite de colaboraciones (null si no tiene)", () => {
            const sinLimite = new Perfil({ ...datosPerfil, habilidadesRequeridas: [habilidadReact], habilidadesOpcionales: [], proyecto });
            const conLimite = new Perfil({ ...datosPerfil, habilidadesRequeridas: [habilidadReact], habilidadesOpcionales: [], limiteColaboraciones: 4, proyecto });

            expect(PerfilService.toDTO(sinLimite).limiteColaboraciones).toBeNull();
            expect(PerfilService.toDTO(conLimite).limiteColaboraciones).toBe(4);
        });

        it("no expone las postulaciones: son datos que ve el colectivo, no cualquiera que lea el perfil", () => {
            const perfil = crearPerfilExistente();
            perfil.postulaciones.push({ estado: "Pendiente" });

            expect(PerfilService.toDTO(perfil)).not.toHaveProperty("postulaciones");
        });

        it("si una habilidad no está poblada deja solo su id", () => {
            const perfil = crearPerfilExistente();
            perfil.habilidadesOpcionales = ["64f0c0ffee64f0c0ffee64f1"];

            expect(PerfilService.toDTO(perfil).habilidadesOpcionales).toEqual(["64f0c0ffee64f0c0ffee64f1"]);
        });
    });

    describe("titularidad: solo el colectivo dueño modifica los perfiles", () => {

        it("otro colectivo no puede crear un perfil", async () => {
            await expect(service.crearPerfil({ proyectoId: "proyecto-1", colectivoId: 99 }, { ...datosPerfil, habilidadesRequeridas: ["react"] }))
                .rejects.toThrow(ForbiddenError);

            expect(perfilRepository.guardarPerfil).not.toHaveBeenCalled();
        });

        it("otro colectivo no puede modificar un perfil", async () => {
            const perfil = crearPerfilExistente();
            perfilRepository.buscarPerfilDeProyecto.mockResolvedValue(perfil);

            await expect(service.actualizarPerfil({ proyectoId: "proyecto-1", perfilId: "perfil-1", colectivoId: 99 }, { nombre: "Robado" }))
                .rejects.toThrow(ForbiddenError);

            expect(perfilRepository.guardarPerfil).not.toHaveBeenCalled();
            expect(perfil.nombre).toBe(datosPerfil.nombre);
        });

        it("otro colectivo no puede eliminar un perfil", async () => {
            perfilRepository.buscarPerfilDeProyecto.mockResolvedValue(crearPerfilExistente());

            await expect(service.eliminarPerfil({ proyectoId: "proyecto-1", perfilId: "perfil-1", colectivoId: 99 }))
                .rejects.toThrow(ForbiddenError);

            expect(perfilRepository.softDelete).not.toHaveBeenCalled();
        });

        it("sin indicar quién opera se rechaza con 403", async () => {
            await expect(service.crearPerfil({ proyectoId: "proyecto-1" }, { ...datosPerfil, habilidadesRequeridas: ["react"] }))
                .rejects.toThrow(ForbiddenError);
        });

        it("el 403 va antes que el 409: un colectivo ajeno no se entera de que el proyecto está cerrado", async () => {
            proyecto.cerrarProyecto();

            await expect(service.crearPerfil({ proyectoId: "proyecto-1", colectivoId: 99 }, { ...datosPerfil, habilidadesRequeridas: ["react"] }))
                .rejects.toThrow(ForbiddenError);
        });
    });

    describe("listarPerfiles", () => {

        it("devuelve los perfiles del proyecto", async () => {
            const perfil = crearPerfilExistente();
            perfilRepository.listarPerfilesPorProyecto.mockResolvedValue([perfil]);

            const perfiles = await service.listarPerfiles("proyecto-1");

            expect(perfiles.map((p) => p.id)).toEqual(["perfil-1"]);
            expect(perfiles[0]).not.toBeInstanceOf(Perfil);
            expect(perfilRepository.listarPerfilesPorProyecto).toHaveBeenCalledWith("proyecto-1");
        });

        it("lanza NotFoundError si el proyecto no existe", async () => {
            proyectoRepository.buscarProyectoPorId.mockResolvedValue(null);

            await expect(service.listarPerfiles("no-existe")).rejects.toThrow(NotFoundError);
        });

    });

    describe("obtenerPerfil", () => {

        it("busca el perfil dentro del proyecto indicado", async () => {
            const perfil = crearPerfilExistente();
            perfilRepository.buscarPerfilDeProyecto.mockResolvedValue(perfil);

            const encontrado = await service.obtenerPerfil("proyecto-1", "perfil-1");

            expect(encontrado.id).toBe("perfil-1");
            expect(encontrado).not.toBeInstanceOf(Perfil);
            expect(perfilRepository.buscarPerfilDeProyecto).toHaveBeenCalledWith("proyecto-1", "perfil-1");
        });

        it("lanza NotFoundError si el perfil no existe en ese proyecto", async () => {
            await expect(service.obtenerPerfil("proyecto-1", "perfil-de-otro-proyecto"))
                .rejects.toThrow("El perfil con ID perfil-de-otro-proyecto no existe en este proyecto");
        });

        it("lanza NotFoundError si el proyecto no existe", async () => {
            proyectoRepository.buscarProyectoPorId.mockResolvedValue(null);

            await expect(service.obtenerPerfil("no-existe", "perfil-1")).rejects.toThrow(NotFoundError);
        });

    });

    describe("crearPerfil", () => {

        it("resuelve los códigos de habilidades y guarda una instancia de Perfil", async () => {
            const perfil = await service.crearPerfil({ proyectoId: "proyecto-1", colectivoId: 1 }, {
                ...datosPerfil, habilidadesRequeridas: ["cypress"], habilidadesOpcionales: ["react"],
            });

            expect(perfilRepository.guardarPerfil).toHaveBeenCalledTimes(1);
            const guardado = perfilRepository.guardarPerfil.mock.calls[0][0];
            expect(guardado).toBeInstanceOf(Perfil);
            expect(guardado.habilidadesRequeridas).toEqual([habilidadCypress]);
            expect(guardado.habilidadesOpcionales).toEqual([habilidadReact]);
            expect(guardado.proyecto).toBe(proyecto);
            // lo que se devuelve es un DTO, no el objeto de dominio
            expect(perfil).not.toBeInstanceOf(Perfil);
            expect(perfil.habilidadesRequeridas.map((h) => h.codigo)).toEqual(["cypress"]);
        });

        it("lanza NotFoundError si alguna habilidad no existe en el catálogo", async () => {
            await expect(service.crearPerfil({ proyectoId: "proyecto-1", colectivoId: 1 }, { ...datosPerfil, habilidadesRequeridas: ["cobol"] }))
                .rejects.toThrow("La habilidad con código cobol no existe");
            expect(perfilRepository.guardarPerfil).not.toHaveBeenCalled();
        });

        it.each([
            ["un objeto con operador de Mongo", { $ne: null }],
            ["un número", 7],
            ["null", null],
            ["un texto vacío", "  "],
            ["una lista", ["react"]],
        ])("rechaza con 422 una habilidad indicada como %s, sin consultar el catálogo", async (_nombre, codigo) => {
            await expect(service.crearPerfil({ proyectoId: "proyecto-1", colectivoId: 1 }, { ...datosPerfil, habilidadesRequeridas: ["react", codigo] }))
                .rejects.toThrow("Cada habilidad debe indicarse con su código, como texto");
            await expect(service.crearPerfil({ proyectoId: "proyecto-1", colectivoId: 1 }, { ...datosPerfil, habilidadesRequeridas: [], habilidadesOpcionales: [codigo] }))
                .rejects.toThrow(UnprocessableEntityError);

            expect(habilidadRepository.buscarHabilidadPorCodigo).not.toHaveBeenCalled();
            expect(perfilRepository.guardarPerfil).not.toHaveBeenCalled();
        });

        it("lanza UnprocessableEntityError si las habilidades no vienen en una lista", async () => {
            await expect(service.crearPerfil({ proyectoId: "proyecto-1", colectivoId: 1 }, { ...datosPerfil, habilidadesRequeridas: "react" }))
                .rejects.toThrow(UnprocessableEntityError);
        });

        it("lanza UnprocessableEntityError (del dominio) si no hay habilidades requeridas", async () => {
            await expect(service.crearPerfil({ proyectoId: "proyecto-1", colectivoId: 1 }, datosPerfil)).rejects.toThrow(UnprocessableEntityError);
            expect(perfilRepository.guardarPerfil).not.toHaveBeenCalled();
        });

        it("lanza ConflictError si el proyecto está cerrado", async () => {
            proyecto.cerrarProyecto();

            await expect(service.crearPerfil({ proyectoId: "proyecto-1", colectivoId: 1 }, { ...datosPerfil, habilidadesRequeridas: ["react"] }))
                .rejects.toThrow(ConflictError);
            expect(perfilRepository.guardarPerfil).not.toHaveBeenCalled();
        });

    });

    describe("actualizarPerfil", () => {

        it("al modificar también rechaza con 422 una habilidad que no es texto, sin consultar el catálogo ni guardar", async () => {
            perfilRepository.buscarPerfilPorId = perfilRepository.buscarPerfilPorId ?? jest.fn();
            await expect(service.actualizarPerfil({ proyectoId: "proyecto-1", perfilId: "perfil-1", colectivoId: 1 }, { habilidadesRequeridas: [{ $ne: null }] }))
                .rejects.toThrow("Cada habilidad debe indicarse con su código, como texto");

            expect(habilidadRepository.buscarHabilidadPorCodigo).not.toHaveBeenCalled();
            expect(perfilRepository.guardarPerfil).not.toHaveBeenCalled();
        });

        let perfil;

        beforeEach(() => {
            perfil = crearPerfilExistente();
            perfilRepository.buscarPerfilDeProyecto.mockResolvedValue(perfil);
        });

        it("cambia solo los campos enviados y conserva las habilidades si no vienen", async () => {
            const actualizado = await service.actualizarPerfil({ proyectoId: "proyecto-1", perfilId: "perfil-1", colectivoId: 1 }, { nombre: "QA Senior", cantidadHoras: 10 });

            expect(actualizado.nombre).toBe("QA Senior");
            expect(actualizado.cantidadHoras).toBe(10);
            expect(actualizado.descripcion).toBe(datosPerfil.descripcion);
            expect(actualizado.habilidadesRequeridas).toEqual([habilidadReact]);
            expect(perfilRepository.guardarPerfil).toHaveBeenCalledWith(perfil);
        });

        it("reemplaza las habilidades que vienen en el cambio", async () => {
            const actualizado = await service.actualizarPerfil({ proyectoId: "proyecto-1", perfilId: "perfil-1", colectivoId: 1 }, { habilidadesOpcionales: ["cypress"] });

            expect(actualizado.habilidadesRequeridas).toEqual([habilidadReact]);
            expect(actualizado.habilidadesOpcionales).toEqual([habilidadCypress]);
        });

        it("no guarda nada si algún dato es inválido", async () => {
            await expect(service.actualizarPerfil({ proyectoId: "proyecto-1", perfilId: "perfil-1", colectivoId: 1 }, { cantidadHoras: -3 }))
                .rejects.toThrow(UnprocessableEntityError);
            await expect(service.actualizarPerfil({ proyectoId: "proyecto-1", perfilId: "perfil-1", colectivoId: 1 }, { habilidadesRequeridas: [] }))
                .rejects.toThrow(UnprocessableEntityError);
            expect(perfilRepository.guardarPerfil).not.toHaveBeenCalled();
        });

        it("lanza NotFoundError si el perfil no es de ese proyecto", async () => {
            perfilRepository.buscarPerfilDeProyecto.mockResolvedValue(null);

            await expect(service.actualizarPerfil({ proyectoId: "proyecto-1", perfilId: "otro", colectivoId: 1 }, { nombre: "X" })).rejects.toThrow(NotFoundError);
        });

        it("lanza ConflictError si el proyecto está cerrado", async () => {
            proyecto.cerrarProyecto();

            await expect(service.actualizarPerfil({ proyectoId: "proyecto-1", perfilId: "perfil-1", colectivoId: 1 }, { nombre: "X" }))
                .rejects.toThrow("No se puede modificar un perfil de un proyecto cerrado");
            expect(perfilRepository.guardarPerfil).not.toHaveBeenCalled();
        });

    });

    describe("eliminarPerfil", () => {

        it("da de baja el perfil por su id (baja lógica)", async () => {
            perfilRepository.buscarPerfilDeProyecto.mockResolvedValue(crearPerfilExistente());

            await service.eliminarPerfil({ proyectoId: "proyecto-1", perfilId: "perfil-1", colectivoId: 1 });

            expect(perfilRepository.softDelete).toHaveBeenCalledWith("perfil-1");
        });

        it("lanza NotFoundError si el perfil se dio de baja justo antes (otra persona lo eliminó)", async () => {
            perfilRepository.buscarPerfilDeProyecto.mockResolvedValue(crearPerfilExistente());
            perfilRepository.softDelete.mockResolvedValue(null);

            await expect(service.eliminarPerfil({ proyectoId: "proyecto-1", perfilId: "perfil-1", colectivoId: 1 })).rejects.toThrow(NotFoundError);
        });

        it("lanza NotFoundError si el perfil no existe en ese proyecto", async () => {
            await expect(service.eliminarPerfil({ proyectoId: "proyecto-1", perfilId: "no-existe", colectivoId: 1 })).rejects.toThrow(NotFoundError);
            expect(perfilRepository.softDelete).not.toHaveBeenCalled();
        });

        it("lanza ConflictError si el proyecto está cerrado", async () => {
            proyecto.cerrarProyecto();
            perfilRepository.buscarPerfilDeProyecto.mockResolvedValue(crearPerfilExistente());

            await expect(service.eliminarPerfil({ proyectoId: "proyecto-1", perfilId: "perfil-1", colectivoId: 1 })).rejects.toThrow(ConflictError);
            expect(perfilRepository.softDelete).not.toHaveBeenCalled();
        });

    });

    describe("colaboraciones aceptadas y postulaciones pendientes", () => {

        const ids = { proyectoId: "proyecto-1", perfilId: "perfil-1", colectivoId: 1 };
        let perfil;

        beforeEach(() => {
            perfil = crearPerfilExistente();
            perfil.limiteColaboraciones = 3;
            perfilRepository.buscarPerfilDeProyecto.mockResolvedValue(perfil);
        });

        it("no deja bajar el límite por debajo de las colaboraciones aceptadas y no guarda nada", async () => {
            postulacionRepository.contarAceptadasDePerfil.mockResolvedValue(3);

            await expect(service.actualizarPerfil(ids, { limiteColaboraciones: 2 })).rejects.toThrow(ConflictError);

            expect(postulacionRepository.contarAceptadasDePerfil).toHaveBeenCalledWith("perfil-1");
            expect(perfilRepository.guardarPerfil).not.toHaveBeenCalled();
        });

        it("deja bajar el límite hasta justo la cantidad de aceptadas", async () => {
            postulacionRepository.contarAceptadasDePerfil.mockResolvedValue(2);

            const actualizado = await service.actualizarPerfil(ids, { limiteColaboraciones: 2 });

            expect(actualizado.limiteColaboraciones).toBe(2);
        });

        it("deja subir el límite", async () => {
            postulacionRepository.contarAceptadasDePerfil.mockResolvedValue(3);

            expect((await service.actualizarPerfil(ids, { limiteColaboraciones: 10 })).limiteColaboraciones).toBe(10);
        });

        it("deja quitar el límite sin consultar las postulaciones", async () => {
            const actualizado = await service.actualizarPerfil(ids, { limiteColaboraciones: null });

            expect(actualizado.limiteColaboraciones).toBeNull();
            expect(postulacionRepository.contarAceptadasDePerfil).not.toHaveBeenCalled();
        });

        it("si no se toca el límite no consulta las postulaciones", async () => {
            await service.actualizarPerfil(ids, { nombre: "Otro nombre" });

            expect(postulacionRepository.contarAceptadasDePerfil).not.toHaveBeenCalled();
        });

        it("un límite inválido da 422 antes de consultar las postulaciones", async () => {
            await expect(service.actualizarPerfil(ids, { limiteColaboraciones: 0 })).rejects.toThrow(UnprocessableEntityError);

            expect(postulacionRepository.contarAceptadasDePerfil).not.toHaveBeenCalled();
        });

        it("al dar de baja el perfil se rechazan sus postulaciones pendientes", async () => {
            await service.eliminarPerfil(ids);

            expect(postulacionRepository.rechazarPendientesDePerfil).toHaveBeenCalledWith("perfil-1");
        });

        it("si no era el dueño no se rechaza ninguna postulación", async () => {
            await expect(service.eliminarPerfil({ ...ids, colectivoId: 99 })).rejects.toThrow(ForbiddenError);

            expect(postulacionRepository.rechazarPendientesDePerfil).not.toHaveBeenCalled();
        });

        it("si el perfil ya estaba dado de baja no se rechaza nada", async () => {
            perfilRepository.softDelete.mockResolvedValue(null);

            await expect(service.eliminarPerfil(ids)).rejects.toThrow(NotFoundError);

            expect(postulacionRepository.rechazarPendientesDePerfil).not.toHaveBeenCalled();
        });
    });
});
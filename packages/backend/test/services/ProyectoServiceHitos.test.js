import { jest } from "@jest/globals";
import { ProyectoService } from "../../services/Proyecto.service.js";
import { Proyecto } from "../../domain/Proyecto.js";
import { Hito } from "../../domain/Hito.js";
import { NotFoundError } from "../../errors/NotFoundError.js";
import { ConflictError } from "../../errors/ConflictError.js";
import { ForbiddenError } from "../../errors/ForbiddenError.js";
import { UnprocessableEntityError } from "../../errors/UnprocessableEntityError.js";
import { SinPostulacionesRepository } from "../../repository/SinPostulaciones.repository.js";

describe("ProyectoService: hitos", () => {

    let proyecto;
    let hitoExistente;
    let proyectoRepository;
    let service;

    beforeEach(() => {
        proyecto = new Proyecto({ titulo: "Mi proyecto", descripcion: "Una descripción", colectivo: { id: 1 } });
        proyecto.id = "proyecto-1";

        hitoExistente = new Hito({ descripcion: "Primer avance", porcentajeConcrecion: 20, fecha: new Date("2026-05-01"), proyecto });
        hitoExistente.id = "hito-1";
        proyecto.agregarHito(hitoExistente);

        // El repositorio real usa MongoDB: en los tests de servicio se reemplaza por un mock
        proyectoRepository = {
            buscarProyectoPorId: jest.fn(async () => proyecto),
            guardarProyecto: jest.fn(async (p) => p),
        };
        service = new ProyectoService(proyectoRepository, {}, {}, {}, new SinPostulacionesRepository());
    });

    describe("listarHitos", () => {

        it("devuelve los hitos ordenados por fecha", async () => {
            const anterior = new Hito({ descripcion: "Relevamiento", porcentajeConcrecion: 5, fecha: new Date("2026-04-01"), proyecto });
            proyecto.agregarHito(anterior);

            const hitos = await service.listarHitos("proyecto-1");

            expect(hitos.map((h) => h.descripcion)).toEqual(["Relevamiento", "Primer avance"]);
            expect(hitos[0]).not.toBeInstanceOf(Hito);
        });

        it("lanza NotFoundError si el proyecto no existe", async () => {
            proyectoRepository.buscarProyectoPorId.mockResolvedValue(null);

            await expect(service.listarHitos("no-existe")).rejects.toThrow(NotFoundError);
        });

    });

    describe("obtenerHito", () => {

        it("devuelve el hito pedido", async () => {
            expect(await service.obtenerHito("proyecto-1", "hito-1")).toEqual({
                id: "hito-1",
                descripcion: "Primer avance",
                porcentajeConcrecion: 20,
                fecha: new Date("2026-05-01"),
            });
        });

        it("lanza NotFoundError si el hito no existe", async () => {
            await expect(service.obtenerHito("proyecto-1", "no-existe"))
                .rejects.toThrow("El hito con ID no-existe no existe en este proyecto");
        });

    });

    describe("agregarHito", () => {

        it("guarda el proyecto y devuelve el hito creado (no el proyecto)", async () => {
            const hito = await service.agregarHito({ proyectoId: "proyecto-1", colectivoId: 1 }, { descripcion: "MVP", porcentajeConcrecion: 50, fecha: "2026-06-01" });

            expect(hito).not.toBeInstanceOf(Hito);
            expect(hito.descripcion).toBe("MVP");
            expect(hito.fecha).toEqual(new Date("2026-06-01"));
            expect(proyecto.hitos.some((h) => h.descripcion === "MVP")).toBe(true);
            expect(proyectoRepository.guardarProyecto).toHaveBeenCalledWith(proyecto);
        });

        it("no guarda nada si los datos son inválidos", async () => {
            await expect(service.agregarHito({ proyectoId: "proyecto-1", colectivoId: 1 }, { descripcion: "MVP", porcentajeConcrecion: 150 }))
                .rejects.toThrow(UnprocessableEntityError);
            expect(proyectoRepository.guardarProyecto).not.toHaveBeenCalled();
        });

        it("lanza ConflictError si el proyecto está cerrado", async () => {
            proyecto.cerrarProyecto();

            await expect(service.agregarHito({ proyectoId: "proyecto-1", colectivoId: 1 }, { descripcion: "MVP", porcentajeConcrecion: 50 }))
                .rejects.toThrow(ConflictError);
            expect(proyectoRepository.guardarProyecto).not.toHaveBeenCalled();
        });

    });

    describe("actualizarHito", () => {

        it("cambia solo los campos enviados y devuelve el hito", async () => {
            const hito = await service.actualizarHito({ proyectoId: "proyecto-1", hitoId: "hito-1", colectivoId: 1 }, { porcentajeConcrecion: 70 });

            expect(hito).not.toBeInstanceOf(Hito);
            expect(hito.porcentajeConcrecion).toBe(70);
            expect(hito.descripcion).toBe("Primer avance");
            expect(hitoExistente.porcentajeConcrecion).toBe(70);
            expect(proyectoRepository.guardarProyecto).toHaveBeenCalledWith(proyecto);
        });

        it("lanza ConflictError si el proyecto está cerrado", async () => {
            proyecto.cerrarProyecto();

            await expect(service.actualizarHito({ proyectoId: "proyecto-1", hitoId: "hito-1", colectivoId: 1 }, { porcentajeConcrecion: 70 }))
                .rejects.toThrow("No se puede modificar un hito de un proyecto cerrado");
            expect(proyectoRepository.guardarProyecto).not.toHaveBeenCalled();
        });

    });

    describe("eliminarHito", () => {

        it("da de baja el hito (baja lógica) y guarda", async () => {
            await service.eliminarHito({ proyectoId: "proyecto-1", hitoId: "hito-1", colectivoId: 1 });

            expect(hitoExistente.eliminado).toBe(true);
            expect(proyecto.hitosActivos()).not.toContain(hitoExistente);
            expect(proyectoRepository.guardarProyecto).toHaveBeenCalledWith(proyecto);
        });

        it("un hito dado de baja ya no aparece en la lista ni en el detalle", async () => {
            await service.eliminarHito({ proyectoId: "proyecto-1", hitoId: "hito-1", colectivoId: 1 });

            expect((await service.listarHitos("proyecto-1")).map((x) => x.id)).not.toContain("hito-1");
            await expect(service.obtenerHito("proyecto-1", "hito-1")).rejects.toThrow(NotFoundError);
            expect((await service.obtenerProyecto("proyecto-1")).hitos.map((x) => x.id)).not.toContain("hito-1");
        });

        it("lanza NotFoundError si el hito no existe", async () => {
            await expect(service.eliminarHito({ proyectoId: "proyecto-1", hitoId: "no-existe", colectivoId: 1 })).rejects.toThrow(NotFoundError);
            expect(proyectoRepository.guardarProyecto).not.toHaveBeenCalled();
        });

        it("lanza ConflictError si el proyecto está cerrado", async () => {
            proyecto.cerrarProyecto();

            await expect(service.eliminarHito({ proyectoId: "proyecto-1", hitoId: "hito-1", colectivoId: 1 })).rejects.toThrow(ConflictError);
            expect(proyecto.hitos).toContain(hitoExistente);
        });

    });

    describe("titularidad: solo el colectivo dueño modifica los hitos", () => {

        it("otro colectivo no puede agregar un hito", async () => {
            await expect(service.agregarHito({ proyectoId: "proyecto-1", colectivoId: 99 }, { descripcion: "MVP", porcentajeConcrecion: 50 }))
                .rejects.toThrow(ForbiddenError);

            expect(proyectoRepository.guardarProyecto).not.toHaveBeenCalled();
            expect(proyecto.hitos).toHaveLength(1);
        });

        it("otro colectivo no puede modificar un hito", async () => {
            await expect(service.actualizarHito({ proyectoId: "proyecto-1", hitoId: "hito-1", colectivoId: 99 }, { porcentajeConcrecion: 70 }))
                .rejects.toThrow(ForbiddenError);

            expect(proyectoRepository.guardarProyecto).not.toHaveBeenCalled();
            expect(hitoExistente.porcentajeConcrecion).toBe(20);
        });

        it("otro colectivo no puede eliminar un hito", async () => {
            await expect(service.eliminarHito({ proyectoId: "proyecto-1", hitoId: "hito-1", colectivoId: 99 }))
                .rejects.toThrow(ForbiddenError);

            expect(proyectoRepository.guardarProyecto).not.toHaveBeenCalled();
            expect(proyecto.hitos).toHaveLength(1);
        });

        it("sin indicar quién opera se rechaza con 403", async () => {
            await expect(service.agregarHito({ proyectoId: "proyecto-1" }, { descripcion: "MVP", porcentajeConcrecion: 50 }))
                .rejects.toThrow(ForbiddenError);
        });

        it("el 403 va antes que el 409: un colectivo ajeno no se entera de que el proyecto está cerrado", async () => {
            proyecto.cerrarProyecto();

            await expect(service.agregarHito({ proyectoId: "proyecto-1", colectivoId: 99 }, { descripcion: "MVP", porcentajeConcrecion: 50 }))
                .rejects.toThrow(ForbiddenError);
        });
    });
});
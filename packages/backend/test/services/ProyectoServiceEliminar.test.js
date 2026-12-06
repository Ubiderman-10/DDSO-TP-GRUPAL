import { jest } from "@jest/globals";
import { ProyectoService } from "../../services/Proyecto.service.js";
import { Proyecto } from "../../domain/Proyecto.js";
import { Colectivo } from "../../domain/Colectivo.js";
import { TipoDeColectivo } from "../../domain/TipoDeColectivo.js";
import { NotFoundError } from "../../errors/NotFoundError.js";
import { ForbiddenError } from "../../errors/ForbiddenError.js";
import { ConflictError } from "../../errors/ConflictError.js";

describe("ProyectoService: eliminarProyecto", () => {

    let colectivo;
    let proyecto;
    let proyectoRepository;
    let perfilRepository;
    let colectivoRepository;
    let service;
    let postulacionRepository;

    beforeEach(() => {
        colectivo = new Colectivo({ id: "colectivo-1", nombre: "Colectivo", descripcion: "Uno", tipo: new TipoDeColectivo({ nombre: "ONG" }) });
        proyecto = new Proyecto({ titulo: "Mi proyecto", descripcion: "Una descripción", colectivo });
        proyecto.id = "proyecto-1";
        colectivo.agregarProyecto("proyecto-1");
        colectivo.agregarProyecto("proyecto-2");

        // Los repositorios reales usan MongoDB: en los tests de servicio se reemplazan por mocks
        proyectoRepository = {
            buscarProyectoPorId: jest.fn(async () => proyecto),
            softDelete: jest.fn(async (id) => ({ id })),
        };
        perfilRepository = { softDeleteDeProyecto: jest.fn(async () => ({ modifiedCount: 2 })) };
        colectivoRepository = {
            buscarColectivoPorId: jest.fn(async (id) => (id === "colectivo-1" ? colectivo : null)),
            guardarColectivo: jest.fn(async (c) => c),
        };

        postulacionRepository = { rechazarPendientesDeProyecto: jest.fn(async () => 0) };
        service = new ProyectoService(proyectoRepository, colectivoRepository, {}, perfilRepository, postulacionRepository);
    });

    it("da de baja los perfiles del proyecto y después el proyecto (baja lógica)", async () => {
        await service.eliminarProyecto({ proyectoId: "proyecto-1", colectivoId: "colectivo-1" });

        expect(perfilRepository.softDeleteDeProyecto).toHaveBeenCalledWith("proyecto-1");
        expect(proyectoRepository.softDelete).toHaveBeenCalledWith("proyecto-1");

        // Primero los hijos (perfiles) y después el padre (proyecto)
        const ordenPerfiles = perfilRepository.softDeleteDeProyecto.mock.invocationCallOrder[0];
        const ordenProyecto = proyectoRepository.softDelete.mock.invocationCallOrder[0];
        expect(ordenPerfiles).toBeLessThan(ordenProyecto);
    });

    it("saca el proyecto del colectivo después de darlo de baja, sin tocar los otros", async () => {
        await service.eliminarProyecto({ proyectoId: "proyecto-1", colectivoId: "colectivo-1" });

        expect(colectivo.proyectos).toEqual(["proyecto-2"]);
        expect(colectivoRepository.guardarColectivo).toHaveBeenCalledWith(colectivo);

        const ordenProyecto = proyectoRepository.softDelete.mock.invocationCallOrder[0];
        const ordenColectivo = colectivoRepository.guardarColectivo.mock.invocationCallOrder[0];
        expect(ordenProyecto).toBeLessThan(ordenColectivo);
    });

    it("lanza NotFoundError y no borra nada si el proyecto no existe", async () => {
        proyectoRepository.buscarProyectoPorId.mockResolvedValue(null);

        await expect(service.eliminarProyecto({ proyectoId: "no-existe", colectivoId: "colectivo-1" })).rejects.toThrow(NotFoundError);

        expect(perfilRepository.softDeleteDeProyecto).not.toHaveBeenCalled();
        expect(proyectoRepository.softDelete).not.toHaveBeenCalled();
    });

    it("si falla la baja de los perfiles, el proyecto no se da de baja", async () => {
        perfilRepository.softDeleteDeProyecto.mockRejectedValue(new Error("se cayó la base"));

        await expect(service.eliminarProyecto({ proyectoId: "proyecto-1", colectivoId: "colectivo-1" })).rejects.toThrow("se cayó la base");

        expect(proyectoRepository.softDelete).not.toHaveBeenCalled();
    });

    it("lanza NotFoundError si el proyecto se dio de baja justo antes (otra persona lo eliminó)", async () => {
        proyectoRepository.softDelete.mockResolvedValue(null);

        await expect(service.eliminarProyecto({ proyectoId: "proyecto-1", colectivoId: "colectivo-1" })).rejects.toThrow(NotFoundError);

        expect(colectivoRepository.guardarColectivo).not.toHaveBeenCalled();
    });

    it("otro colectivo no puede eliminar el proyecto y no se borra nada", async () => {
        await expect(service.eliminarProyecto({ proyectoId: "proyecto-1", colectivoId: "colectivo-ajeno" })).rejects.toThrow(ForbiddenError);

        expect(perfilRepository.softDeleteDeProyecto).not.toHaveBeenCalled();
        expect(proyectoRepository.softDelete).not.toHaveBeenCalled();
        expect(colectivoRepository.guardarColectivo).not.toHaveBeenCalled();
    });

    it("sin indicar quién opera se rechaza con 403 y no se borra nada", async () => {
        await expect(service.eliminarProyecto({ proyectoId: "proyecto-1" })).rejects.toThrow(ForbiddenError);

        expect(proyectoRepository.softDelete).not.toHaveBeenCalled();
    });

    it("al dar de baja el proyecto rechaza sus postulaciones pendientes, y recién después de sacarlo del colectivo", async () => {
        await service.eliminarProyecto({ proyectoId: "proyecto-1", colectivoId: "colectivo-1" });

        expect(postulacionRepository.rechazarPendientesDeProyecto).toHaveBeenCalledWith("proyecto-1");
        const ordenDeColectivo = colectivoRepository.guardarColectivo.mock.invocationCallOrder[0];
        const ordenDeRechazo = postulacionRepository.rechazarPendientesDeProyecto.mock.invocationCallOrder[0];
        expect(ordenDeRechazo).toBeGreaterThan(ordenDeColectivo);
    });

    it("si no era el dueño o el proyecto ya estaba dado de baja no se rechaza nada", async () => {
        await expect(service.eliminarProyecto({ proyectoId: "proyecto-1", colectivoId: "colectivo-ajeno" })).rejects.toThrow();
        proyectoRepository.softDelete.mockResolvedValue(null);
        await expect(service.eliminarProyecto({ proyectoId: "proyecto-1", colectivoId: "colectivo-1" })).rejects.toThrow();

        expect(postulacionRepository.rechazarPendientesDeProyecto).not.toHaveBeenCalled();
    });
});
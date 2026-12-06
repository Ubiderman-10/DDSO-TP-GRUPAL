import { jest } from "@jest/globals";
import { ProyectoService } from "../../services/Proyecto.service.js";
import { Proyecto, EstadoProyecto } from "../../domain/Proyecto.js";
import { UnprocessableEntityError } from "../../errors/UnprocessableEntityError.js";
import { ConflictError } from "../../errors/ConflictError.js";

describe("ProyectoService - cierre automático", () => {
    const AHORA = new Date("2026-11-13T12:00:00Z");
    const AYER = new Date("2026-11-12T12:00:00Z");
    const MANANA = new Date(Date.now() + 86_400_000);
    const colectivo = { id: "colectivo-1", nombre: "Colectivo", agregarProyecto: jest.fn() };

    let proyectos;
    let postulacionRepository;
    let proyectoRepository;
    let service;

    const sembrar = (id, { programado = null, cerrado = false } = {}) => {
        const proyecto = new Proyecto({ titulo: `Proyecto ${id}`, descripcion: "Descripción", colectivo });
        proyecto.id = id;
        proyecto.fechaCierreProgramada = programado;
        if (cerrado) proyecto.cerrarProyecto(AYER);
        proyectos.set(id, proyecto);
        return proyecto;
    };

    beforeEach(() => {
        proyectos = new Map();
        postulacionRepository = { rechazarPendientesDeProyecto: jest.fn(async () => 1) };
        proyectoRepository = {
            buscarProyectoPorId: jest.fn(async (id) => proyectos.get(id) ?? null),
            guardarProyecto: jest.fn(async (proyecto) => proyecto),
            buscarVencidosParaCerrar: jest.fn(async (ahora) =>
                [...proyectos.values()].filter((p) => !p.proyectoCerrado() && p.cierreProgramadoCumplido(ahora))),
        };
        const colectivoRepository = { buscarColectivoPorId: jest.fn(async () => ({ ...colectivo, agregarProyecto: jest.fn() })), guardarColectivo: jest.fn() };
        service = new ProyectoService(proyectoRepository, colectivoRepository, {}, {}, postulacionRepository);
    });

    describe("programar el cierre desde actualizarProyecto", () => {
        it("guarda la fecha y la devuelve en el DTO", async () => {
            sembrar("p1");

            const dto = await service.actualizarProyecto({ proyectoId: "p1", colectivoId: "colectivo-1" }, { fechaCierreProgramada: MANANA.toISOString() });

            expect(dto.fechaCierreProgramada).toEqual(MANANA);
            expect(proyectoRepository.guardarProyecto).toHaveBeenCalledTimes(1);
        });

        it("null la borra", async () => {
            sembrar("p1", { programado: MANANA });

            const dto = await service.actualizarProyecto({ proyectoId: "p1", colectivoId: "colectivo-1" }, { fechaCierreProgramada: null });

            expect(dto.fechaCierreProgramada).toBeNull();
        });

        it("una fecha pasada se rechaza con 422 y no guarda nada", async () => {
            sembrar("p1");

            await expect(service.actualizarProyecto({ proyectoId: "p1", colectivoId: "colectivo-1" }, { fechaCierreProgramada: AYER.toISOString() }))
                .rejects.toThrow(UnprocessableEntityError);

            expect(proyectoRepository.guardarProyecto).not.toHaveBeenCalled();
        });

        it("un proyecto cerrado no admite programar el cierre: 409", async () => {
            sembrar("p1", { cerrado: true });

            await expect(service.actualizarProyecto({ proyectoId: "p1", colectivoId: "colectivo-1" }, { fechaCierreProgramada: MANANA.toISOString() }))
                .rejects.toThrow(ConflictError);
        });

        it("solo el colectivo dueño puede programarlo", async () => {
            sembrar("p1");

            await expect(service.actualizarProyecto({ proyectoId: "p1", colectivoId: "otro" }, { fechaCierreProgramada: MANANA.toISOString() }))
                .rejects.toThrow("Solo el colectivo dueño");
        });
    });

    describe("cerrarProyectosVencidos", () => {
        it("cierra los proyectos cuya fecha se cumplió, con las mismas consecuencias que el cierre manual", async () => {
            const vencido = sembrar("p1", { programado: AYER });

            const cerrados = await service.cerrarProyectosVencidos(AHORA);

            expect(cerrados).toBe(1);
            expect(vencido.estado).toBe(EstadoProyecto.CERRADO);
            expect(vencido.fechaCierre).toEqual(AHORA);
            expect(vencido.fechaCierreProgramada).toBeNull();
            expect(vencido.busquedaAbierta).toBe(false);
            expect(proyectoRepository.guardarProyecto).toHaveBeenCalledWith(vencido);
            expect(postulacionRepository.rechazarPendientesDeProyecto).toHaveBeenCalledWith("p1");
        });

        it("no toca los proyectos con la fecha a futuro, sin fecha o ya cerrados", async () => {
            const futuro = sembrar("p1", { programado: MANANA });
            const sinFecha = sembrar("p2");
            sembrar("p3", { cerrado: true });

            expect(await service.cerrarProyectosVencidos(AHORA)).toBe(0);

            expect(futuro.estado).toBe(EstadoProyecto.PUBLICADO);
            expect(sinFecha.estado).toBe(EstadoProyecto.PUBLICADO);
            expect(proyectoRepository.guardarProyecto).not.toHaveBeenCalled();
            expect(postulacionRepository.rechazarPendientesDeProyecto).not.toHaveBeenCalled();
        });

        it("cierra varios en una pasada y cuenta cuántos", async () => {
            sembrar("p1", { programado: AYER });
            sembrar("p2", { programado: AYER });

            expect(await service.cerrarProyectosVencidos(AHORA)).toBe(2);
            expect(postulacionRepository.rechazarPendientesDeProyecto).toHaveBeenCalledTimes(2);
        });

        it("si uno falla, sigue con los demás y no lo cuenta (la próxima pasada lo reintenta)", async () => {
            const error = jest.spyOn(console, "error").mockImplementation(() => {});
            sembrar("p1", { programado: AYER });
            const bueno = sembrar("p2", { programado: AYER });
            proyectoRepository.guardarProyecto.mockImplementationOnce(async () => { throw new Error("la base no responde"); });

            expect(await service.cerrarProyectosVencidos(AHORA)).toBe(1);

            expect(bueno.estado).toBe(EstadoProyecto.CERRADO);
            expect(error).toHaveBeenCalled();
            error.mockRestore();
        });

        it("sin indicar el momento usa el actual", async () => {
            sembrar("p1", { programado: new Date(Date.now() - 1000) });

            expect(await service.cerrarProyectosVencidos()).toBe(1);
        });
    });

    describe("cierre manual", () => {
        it("sigue rechazando las pendientes y borrando la fecha programada", async () => {
            const proyecto = sembrar("p1", { programado: MANANA });

            const dto = await service.cerrarProyecto({ proyectoId: "p1", colectivoId: "colectivo-1" });

            expect(dto.estado).toBe(EstadoProyecto.CERRADO);
            expect(dto.fechaCierreProgramada).toBeNull();
            expect(proyecto.fechaCierreProgramada).toBeNull();
            expect(postulacionRepository.rechazarPendientesDeProyecto).toHaveBeenCalledWith("p1");
        });
    });
});

import { jest } from "@jest/globals";
import { iniciarCierreAutomatico } from "../../jobs/CierreAutomatico.job.js";

describe("Planificador del cierre automático", () => {
    let service;
    let detener;

    beforeEach(() => {
        jest.useFakeTimers();
        service = { cerrarProyectosVencidos: jest.fn(async () => 0) };
    });

    afterEach(() => {
        detener?.();
        jest.useRealTimers();
        jest.restoreAllMocks();
    });

    it("corre una vez al arrancar (por si el servidor estuvo apagado cuando se cumplió la fecha)", () => {
        detener = iniciarCierreAutomatico(service, { intervaloMs: 1000 });

        expect(service.cerrarProyectosVencidos).toHaveBeenCalledTimes(1);
    });

    it("después corre cada intervalo", async () => {
        detener = iniciarCierreAutomatico(service, { intervaloMs: 1000 });

        await jest.advanceTimersByTimeAsync(3000);

        expect(service.cerrarProyectosVencidos).toHaveBeenCalledTimes(4);
    });

    it("por defecto corre cada minuto", async () => {
        detener = iniciarCierreAutomatico(service);

        await jest.advanceTimersByTimeAsync(59_000);
        expect(service.cerrarProyectosVencidos).toHaveBeenCalledTimes(1);

        await jest.advanceTimersByTimeAsync(1000);
        expect(service.cerrarProyectosVencidos).toHaveBeenCalledTimes(2);
    });

    it("la función que devuelve lo detiene", async () => {
        detener = iniciarCierreAutomatico(service, { intervaloMs: 1000 });
        detener();

        await jest.advanceTimersByTimeAsync(5000);

        expect(service.cerrarProyectosVencidos).toHaveBeenCalledTimes(1);
    });

    it("si una pasada falla, lo loguea y las siguientes siguen corriendo", async () => {
        const error = jest.spyOn(console, "error").mockImplementation(() => {});
        service.cerrarProyectosVencidos.mockRejectedValueOnce(new Error("sin conexión"));
        detener = iniciarCierreAutomatico(service, { intervaloMs: 1000 });

        await jest.advanceTimersByTimeAsync(1000);

        expect(error).toHaveBeenCalledTimes(1);
        expect(service.cerrarProyectosVencidos).toHaveBeenCalledTimes(2);
    });

    it("si una pasada tarda más que el intervalo, no se pisa con la siguiente", async () => {
        let terminar;
        service.cerrarProyectosVencidos.mockImplementationOnce(() => new Promise((resolver) => { terminar = () => resolver(0); }));
        detener = iniciarCierreAutomatico(service, { intervaloMs: 1000 });

        await jest.advanceTimersByTimeAsync(3000);
        expect(service.cerrarProyectosVencidos).toHaveBeenCalledTimes(1);

        terminar();
        await jest.advanceTimersByTimeAsync(1000);
        expect(service.cerrarProyectosVencidos).toHaveBeenCalledTimes(2);
    });

    it("avisa por consola cuántos proyectos cerró", async () => {
        const log = jest.spyOn(console, "log").mockImplementation(() => {});
        service.cerrarProyectosVencidos.mockResolvedValueOnce(2);

        detener = iniciarCierreAutomatico(service, { intervaloMs: 1000 });
        await jest.advanceTimersByTimeAsync(0);

        expect(log).toHaveBeenCalledWith(expect.stringContaining("2 proyecto"));
    });
});

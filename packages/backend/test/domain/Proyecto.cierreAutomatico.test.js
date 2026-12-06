import { Proyecto, EstadoProyecto } from "../../domain/Proyecto.js";
import { UnprocessableEntityError } from "../../errors/UnprocessableEntityError.js";
import { ConflictError } from "../../errors/ConflictError.js";

describe("Dominio: Proyecto - cierre automático", () => {
    const AHORA = new Date("2026-11-13T12:00:00Z");
    const MANANA = new Date("2026-11-14T12:00:00Z");
    const AYER = new Date("2026-11-12T12:00:00Z");

    const crear = () => new Proyecto({ titulo: "Mi proyecto", descripcion: "Una descripción", colectivo: { id: 1 } });
    const abierto = () => {
        const proyecto = crear();
        proyecto.actualizarBusqueda({ busquedaAbierta: true });
        return proyecto;
    };

    describe("programarCierre", () => {
        it("un proyecto nuevo no tiene cierre programado", () => {
            expect(crear().fechaCierreProgramada).toBeNull();
        });

        it("guarda una fecha futura, venga como Date o como texto", () => {
            const conDate = crear();
            conDate.programarCierre(MANANA, AHORA);
            const conTexto = crear();
            conTexto.programarCierre("2026-11-14T12:00:00.000Z", AHORA);

            expect(conDate.fechaCierreProgramada).toEqual(MANANA);
            expect(conTexto.fechaCierreProgramada).toEqual(MANANA);
        });

        it("undefined no cambia nada y null borra la fecha", () => {
            const proyecto = crear();
            proyecto.programarCierre(MANANA, AHORA);

            proyecto.programarCierre(undefined, AHORA);
            expect(proyecto.fechaCierreProgramada).toEqual(MANANA);

            proyecto.programarCierre(null, AHORA);
            expect(proyecto.fechaCierreProgramada).toBeNull();
        });

        it("rechaza una fecha anterior o igual al momento actual: 422", () => {
            expect(() => crear().programarCierre(AYER, AHORA)).toThrow(UnprocessableEntityError);
            expect(() => crear().programarCierre(AHORA, AHORA)).toThrow("posterior al momento actual");
        });

        it.each(["no-es-fecha", 123, {}, true])("rechaza una fecha inválida (%p): 422", (valor) => {
            expect(() => crear().programarCierre(valor, AHORA)).toThrow("no es válida");
        });

        it("una fecha inválida no pisa la que ya había", () => {
            const proyecto = crear();
            proyecto.programarCierre(MANANA, AHORA);

            expect(() => proyecto.programarCierre(AYER, AHORA)).toThrow(UnprocessableEntityError);

            expect(proyecto.fechaCierreProgramada).toEqual(MANANA);
        });

        it("en un proyecto ya cerrado no se puede programar: 409", () => {
            const proyecto = crear();
            proyecto.cerrarProyecto(AHORA);

            expect(() => proyecto.programarCierre(MANANA, AHORA)).toThrow(ConflictError);
        });
    });

    describe("cuando la fecha se cumple", () => {
        const vencido = () => {
            const proyecto = abierto();
            proyecto.fechaCierreProgramada = AYER;
            return proyecto;
        };

        it("cierreProgramadoCumplido: false sin fecha o a futuro, true desde la fecha (inclusive)", () => {
            const proyecto = abierto();
            expect(proyecto.cierreProgramadoCumplido(AHORA)).toBe(false);

            proyecto.fechaCierreProgramada = MANANA;
            expect(proyecto.cierreProgramadoCumplido(AHORA)).toBe(false);
            expect(proyecto.cierreProgramadoCumplido(MANANA)).toBe(true);
            expect(proyecto.cierreProgramadoCumplido(new Date("2026-11-15T00:00:00Z"))).toBe(true);
        });

        it("debeCerrarseAutomaticamente: solo si sigue publicado y la fecha se cumplió", () => {
            expect(vencido().debeCerrarseAutomaticamente(AHORA)).toBe(true);
            expect(abierto().debeCerrarseAutomaticamente(AHORA)).toBe(false);

            const cerrado = vencido();
            cerrado.cerrarProyecto(AHORA);
            expect(cerrado.debeCerrarseAutomaticamente(AHORA)).toBe(false);
        });

        it("deja de aceptar postulaciones aunque el estado todavía sea Publicado", () => {
            const proyecto = vencido();

            expect(proyecto.estado).toBe(EstadoProyecto.PUBLICADO);
            expect(proyecto.aceptaPostulaciones(AHORA)).toBe(false);
            expect(() => proyecto.validarQueAceptaPostulaciones(AHORA)).toThrow(ConflictError);
            expect(() => proyecto.validarQueAceptaPostulaciones(AHORA)).toThrow("fecha de cierre");
        });

        it("con la fecha a futuro sigue aceptando postulaciones", () => {
            const proyecto = abierto();
            proyecto.programarCierre(MANANA, AHORA);

            expect(proyecto.aceptaPostulaciones(AHORA)).toBe(true);
            expect(() => proyecto.validarQueAceptaPostulaciones(AHORA)).not.toThrow();
        });

        it("tampoco se pueden aceptar postulaciones (aunque la búsqueda esté cerrada, se puede seguir revisando antes de la fecha)", () => {
            const cerradaLaBusqueda = crear();
            cerradaLaBusqueda.programarCierre(MANANA, AHORA);
            expect(() => cerradaLaBusqueda.validarQueSePuedenAceptarPostulaciones(AHORA)).not.toThrow();

            expect(() => vencido().validarQueSePuedenAceptarPostulaciones(AHORA)).toThrow("fecha de cierre");

            const cerrado = crear();
            cerrado.cerrarProyecto(AHORA);
            expect(() => cerrado.validarQueSePuedenAceptarPostulaciones(AHORA)).toThrow("cerrado");
        });
    });

    describe("cerrarProyecto", () => {
        it("usa el momento que se le pasa como fecha de cierre y borra la fecha programada", () => {
            const proyecto = abierto();
            proyecto.programarCierre(MANANA, AHORA);

            proyecto.cerrarProyecto(AHORA);

            expect(proyecto.estado).toBe(EstadoProyecto.CERRADO);
            expect(proyecto.fechaCierre).toEqual(AHORA);
            expect(proyecto.fechaCierreProgramada).toBeNull();
            expect(proyecto.busquedaAbierta).toBe(false);
        });

        it("sin indicar el momento usa el actual", () => {
            const proyecto = crear();
            const antes = Date.now();

            proyecto.cerrarProyecto();

            expect(proyecto.fechaCierre.getTime()).toBeGreaterThanOrEqual(antes);
        });
    });
});

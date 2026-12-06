import { ConflictError } from "../../errors/ConflictError.js";
import { UnprocessableEntityError } from "../../errors/UnprocessableEntityError.js";
import { Postulacion, EstadoPostulacion, OrigenBaja } from "../../domain/Postulacion.js";

describe("Dominio: Postulacion", () => {
    const perfilFalso = { id: "perfil-1", proyecto: "proyecto-1" };
    const personaFalsa = { id: "persona-1", nombreFantasia: "Ana" };

    const crear = (datos = {}) => new Postulacion({ perfil: perfilFalso, personaColaboradora: personaFalsa, ...datos });

    const pendiente = () => crear();
    const aceptada = () => { const p = crear(); p.aceptar(); return p; };
    const rechazada = () => { const p = crear(); p.rechazar(); return p; };
    const dadaDeBaja = (origen = OrigenBaja.PERSONA_COLABORADORA) => { const p = aceptada(); p.darDeBaja(origen); return p; };

    describe("Constructor", () => {
        it("una postulación nueva arranca pendiente, con fecha de postulación y sin revisión ni baja", () => {
            const antes = new Date();
            const postulacion = crear();

            expect(postulacion.estado).toBe(EstadoPostulacion.PENDIENTE);
            expect(postulacion.fechaPostulacion.getTime()).toBeGreaterThanOrEqual(antes.getTime());
            expect(postulacion.fechaRevision).toBeNull();
            expect(postulacion.fechaBaja).toBeNull();
            expect(postulacion.origenBaja).toBeNull();
        });

        it("guarda el perfil y la persona, y toma el proyecto del perfil", () => {
            const postulacion = crear();

            expect(postulacion.perfil).toBe(perfilFalso);
            expect(postulacion.personaColaboradora).toBe(personaFalsa);
            expect(postulacion.proyecto).toBe("proyecto-1");
        });

        it("por defecto no es anónima", () => {
            expect(crear().esAnonima).toBe(false);
        });

        it("puede ser anónima si la persona lo elige", () => {
            expect(crear({ esAnonima: true }).esAnonima).toBe(true);
        });

        it("error si falta el perfil", () => {
            expect(() => crear({ perfil: undefined })).toThrow(UnprocessableEntityError);
            expect(() => crear({ perfil: undefined })).toThrow("La postulación debe tener un perfil");
        });

        it("error si falta la persona colaboradora", () => {
            expect(() => crear({ personaColaboradora: undefined })).toThrow(UnprocessableEntityError);
            expect(() => crear({ personaColaboradora: undefined })).toThrow("La postulación debe tener una persona colaboradora");
        });

        it("error si esAnonima no es un booleano", () => {
            expect(() => crear({ esAnonima: "si" })).toThrow(UnprocessableEntityError);
            expect(() => crear({ esAnonima: "si" })).toThrow("esAnonima debe ser un booleano true o false");
        });
    });

    describe("aceptar", () => {
        it("una pendiente pasa a aceptada y registra la fecha de revisión", () => {
            const ahora = new Date("2026-11-10T10:00:00Z");
            const postulacion = pendiente();

            postulacion.aceptar(ahora);

            expect(postulacion.estado).toBe(EstadoPostulacion.ACEPTADA);
            expect(postulacion.fechaRevision).toBe(ahora);
        });

        it.each([
            ["aceptada", aceptada],
            ["rechazada", rechazada],
            ["dada de baja", dadaDeBaja],
        ])("no se puede aceptar una postulación %s", (_nombre, armar) => {
            const postulacion = armar();
            const estadoAntes = postulacion.estado;

            expect(() => postulacion.aceptar()).toThrow(ConflictError);
            expect(postulacion.estado).toBe(estadoAntes);
        });
    });

    describe("rechazar", () => {
        it("una pendiente pasa a rechazada y registra la fecha de revisión", () => {
            const ahora = new Date("2026-11-10T10:00:00Z");
            const postulacion = pendiente();

            postulacion.rechazar(ahora);

            expect(postulacion.estado).toBe(EstadoPostulacion.RECHAZADA);
            expect(postulacion.fechaRevision).toBe(ahora);
        });

        it.each([
            ["aceptada", aceptada],
            ["rechazada", rechazada],
            ["dada de baja", dadaDeBaja],
        ])("no se puede rechazar una postulación %s", (_nombre, armar) => {
            const postulacion = armar();
            const estadoAntes = postulacion.estado;

            expect(() => postulacion.rechazar()).toThrow(ConflictError);
            expect(postulacion.estado).toBe(estadoAntes);
        });
    });

    describe("darDeBaja", () => {
        it("una aceptada pasa a baja y registra fecha y origen, para ambos orígenes", () => {
            const ahora = new Date("2026-11-12T10:00:00Z");

            for (const origen of Object.values(OrigenBaja)) {
                const postulacion = aceptada();

                postulacion.darDeBaja(origen, ahora);

                expect(postulacion.estado).toBe(EstadoPostulacion.BAJA);
                expect(postulacion.fechaBaja).toBe(ahora);
                expect(postulacion.origenBaja).toBe(origen);
            }
        });

        it("la persona puede retirar una postulación pendiente", () => {
            const postulacion = pendiente();

            postulacion.darDeBaja(OrigenBaja.PERSONA_COLABORADORA);

            expect(postulacion.estado).toBe(EstadoPostulacion.BAJA);
            expect(postulacion.origenBaja).toBe(OrigenBaja.PERSONA_COLABORADORA);
        });

        it("el colectivo no da de baja una pendiente: tiene que rechazarla", () => {
            const postulacion = pendiente();

            expect(() => postulacion.darDeBaja(OrigenBaja.COLECTIVO)).toThrow(ConflictError);
            expect(() => postulacion.darDeBaja(OrigenBaja.COLECTIVO)).toThrow("rechazarla");
            expect(postulacion.estado).toBe(EstadoPostulacion.PENDIENTE);
        });

        it("la baja no cambia la fecha de revisión", () => {
            const revision = new Date("2026-11-10T10:00:00Z");
            const postulacion = pendiente();
            postulacion.aceptar(revision);

            postulacion.darDeBaja(OrigenBaja.COLECTIVO, new Date("2026-11-12T10:00:00Z"));

            expect(postulacion.fechaRevision).toBe(revision);
        });

        it("error si el origen de la baja no es válido o no viene", () => {
            for (const origen of [undefined, null, "otro"]) {
                const postulacion = aceptada();

                expect(() => postulacion.darDeBaja(origen)).toThrow(UnprocessableEntityError);
                expect(postulacion.estado).toBe(EstadoPostulacion.ACEPTADA);
            }
        });

        it.each([
            ["rechazada", rechazada],
            ["dada de baja", dadaDeBaja],
        ])("no se puede dar de baja una postulación %s (la baja es permanente)", (_nombre, armar) => {
            const postulacion = armar();
            const estadoAntes = postulacion.estado;

            expect(() => postulacion.darDeBaja(OrigenBaja.PERSONA_COLABORADORA)).toThrow(ConflictError);
            expect(postulacion.estado).toBe(estadoAntes);
        });
    });

    describe("consultas de estado", () => {
        it("pendiente y aceptada son activas; rechazada y baja no", () => {
            expect(pendiente().esActiva()).toBe(true);
            expect(aceptada().esActiva()).toBe(true);
            expect(rechazada().esActiva()).toBe(false);
            expect(dadaDeBaja().esActiva()).toBe(false);
        });

        it("estaPendiente, estaAceptada y estaDeBaja distinguen cada estado", () => {
            expect(pendiente().estaPendiente()).toBe(true);
            expect(aceptada().estaAceptada()).toBe(true);
            expect(dadaDeBaja().estaDeBaja()).toBe(true);
            expect(rechazada().estaDeBaja()).toBe(false);
        });
    });

    describe("validarQuePuedePostularse (historial de la persona en un proyecto)", () => {
        const otroPerfil = { id: "perfil-2", proyecto: "proyecto-1" };
        const deOtroPerfil = (armar) => { const p = armar(); p.perfil = otroPerfil; return p; };

        it("puede postularse si nunca se postuló", () => {
            expect(() => Postulacion.validarQuePuedePostularse([], "perfil-1")).not.toThrow();
        });

        it("puede volver a postularse si la anterior fue rechazada", () => {
            expect(() => Postulacion.validarQuePuedePostularse([rechazada()], "perfil-1")).not.toThrow();
        });

        it("no puede postularse si ya tiene una pendiente en ese perfil", () => {
            expect(() => Postulacion.validarQuePuedePostularse([pendiente()], "perfil-1")).toThrow(ConflictError);
            expect(() => Postulacion.validarQuePuedePostularse([pendiente()], "perfil-1")).toThrow("Ya tenés una postulación");
        });

        it("no puede postularse si ya tiene una aceptada en ese perfil", () => {
            expect(() => Postulacion.validarQuePuedePostularse([aceptada()], "perfil-1")).toThrow(ConflictError);
        });

        it("una postulación activa en otro perfil del proyecto no lo impide", () => {
            expect(() => Postulacion.validarQuePuedePostularse([deOtroPerfil(pendiente)], "perfil-1")).not.toThrow();
        });

        it("una baja bloquea todo el proyecto, también en otros perfiles y sea cual sea el origen", () => {
            for (const origen of Object.values(OrigenBaja)) {
                expect(() => Postulacion.validarQuePuedePostularse([deOtroPerfil(() => dadaDeBaja(origen))], "perfil-1")).toThrow(ConflictError);
            }
            expect(() => Postulacion.validarQuePuedePostularse([dadaDeBaja()], "perfil-1")).toThrow("baja");
        });

        it("compara los perfiles por valor aunque vengan como documento con _id", () => {
            const conObjectId = pendiente();
            conObjectId.perfil = { _id: { toString: () => "perfil-1" } };

            expect(() => Postulacion.validarQuePuedePostularse([conObjectId], "perfil-1")).toThrow(ConflictError);
        });
    });
});

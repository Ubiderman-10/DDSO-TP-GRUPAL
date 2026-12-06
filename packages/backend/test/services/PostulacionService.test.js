import { jest } from "@jest/globals";
import { PostulacionService } from "../../services/Postulacion.service.js";
import { Postulacion, EstadoPostulacion, OrigenBaja } from "../../domain/Postulacion.js";
import { Perfil, UnidadCompromiso, ModalidadColaboracion } from "../../domain/Perfil.js";
import { Proyecto } from "../../domain/Proyecto.js";
import { Habilidad } from "../../domain/Habilidad.js";
import { PersonaColaboradora } from "../../domain/PersonaColaboradora.js";
import { NotFoundError } from "../../errors/NotFoundError.js";
import { ConflictError } from "../../errors/ConflictError.js";
import { ForbiddenError } from "../../errors/ForbiddenError.js";
import { UnprocessableEntityError } from "../../errors/UnprocessableEntityError.js";

const idDe = (referencia) => String(referencia?._id ?? referencia?.id ?? referencia);

describe("PostulacionService", () => {

    const habilidadReact = new Habilidad({ titulo: "Desarrollo Web React", codigo: "react" });
    const habilidadCypress = new Habilidad({ titulo: "Testing E2E con Cypress", codigo: "cypress" });

    let proyecto;
    let perfil;
    let ana;
    let postulaciones;
    let postulacionRepository;
    let perfilRepository;
    let proyectoRepository;
    let personaColaboradoraRepository;
    let service;

    const crearPersona = (id, habilidades) => {
        const persona = new PersonaColaboradora({ nombre: "Persona", apellido: id, habilidades });
        persona.id = id;
        return persona;
    };

    const crearPerfil = (id, limiteColaboraciones = null) => {
        const nuevo = new Perfil({
            nombre: "Desarrollador", descripcion: "Desarrollo web",
            unidadCompromiso: UnidadCompromiso.HORAS_MENSUALES, cantidadHoras: 10,
            modalidadesColaboracion: [ModalidadColaboracion.GRATUITA],
            habilidadesRequeridas: [habilidadReact], habilidadesOpcionales: [],
            limiteColaboraciones, proyecto,
        });
        nuevo.id = id;
        return nuevo;
    };

    // Deja una postulación ya guardada, en el estado indicado, para armar escenarios
    const sembrar = (persona, estado = EstadoPostulacion.PENDIENTE, perfilDeLaPostulacion = perfil) => {
        const postulacion = new Postulacion({ perfil: perfilDeLaPostulacion, personaColaboradora: persona });
        if (estado === EstadoPostulacion.ACEPTADA) postulacion.aceptar();
        if (estado === EstadoPostulacion.RECHAZADA) postulacion.rechazar();
        if (estado === EstadoPostulacion.BAJA) { postulacion.aceptar(); postulacion.darDeBaja(OrigenBaja.PERSONA_COLABORADORA); }
        postulacion.id = `postulacion-${postulaciones.length + 1}`;
        postulaciones.push(postulacion);
        return postulacion;
    };

    beforeEach(() => {
        proyecto = new Proyecto({ titulo: "Mi proyecto", descripcion: "Una descripción", colectivo: { id: "colectivo-1" } });
        proyecto.id = "proyecto-1";
        proyecto.actualizarBusqueda({ busquedaAbierta: true });

        perfil = crearPerfil("perfil-1");
        ana = crearPersona("persona-1", [habilidadReact]);
        postulaciones = [];

        // Los repositorios reales usan MongoDB: acá se reemplazan por versiones en memoria.
        // Como una base de verdad, leer devuelve una COPIA: cambiar lo leído no cambia lo guardado hasta guardarlo.
        // (Es lo que permite probar las carreras: dos lecturas de la misma postulación son objetos distintos.)
        const copia = (p) => Object.assign(Object.create(Object.getPrototypeOf(p)), p);
        const guardada = (id) => postulaciones.find((p) => p.id === id);
        postulacionRepository = {
            guardarPostulacion: jest.fn(async (postulacion) => {
                postulacion.id ??= `postulacion-${postulaciones.length + 1}`;
                const indice = postulaciones.findIndex((p) => p.id === postulacion.id);
                if (indice === -1) postulaciones.push(postulacion);
                else postulaciones[indice] = postulacion;
                return postulacion;
            }),
            buscarPostulacionPorId: jest.fn(async (id) => (guardada(id) ? copia(guardada(id)) : null)),
            // Las dos operaciones atómicas: solo cambian el estado si en la "base" sigue siendo el esperado
            aceptarSiSiguePendiente: jest.fn(async (id, fechaRevision) => {
                const actual = guardada(id);
                if (!actual?.estaPendiente()) return null;
                Object.assign(actual, { estado: EstadoPostulacion.ACEPTADA, fechaRevision });
                return copia(actual);
            }),
            deshacerAceptacion: jest.fn(async (id) => {
                const actual = guardada(id);
                if (!actual?.estaAceptada()) return null;
                Object.assign(actual, { estado: EstadoPostulacion.PENDIENTE, fechaRevision: null });
                return copia(actual);
            }),
            buscarDePersonaEnProyecto: jest.fn(async (personaId, proyectoId) =>
                postulaciones.filter((p) => idDe(p.personaColaboradora) === personaId && idDe(p.proyecto) === proyectoId)),
            buscarDePerfil: jest.fn(async (perfilId) =>
                postulaciones.filter((p) => idDe(p.perfil) === perfilId)),
            contarAceptadasDePerfil: jest.fn(async (perfilId) =>
                postulaciones.filter((p) => idDe(p.perfil) === perfilId && p.estaAceptada()).length),
        };
        perfilRepository = {
            buscarPerfilDeProyecto: jest.fn(async (proyectoId, perfilId) => (proyectoId === proyecto.id && perfilId === perfil.id ? perfil : null)),
            buscarPerfilPorId: jest.fn(async (perfilId) => (perfilId === perfil.id ? perfil : null)),
        };
        proyectoRepository = { buscarProyectoPorId: jest.fn(async (id) => (id === proyecto.id ? proyecto : null)) };
        personaColaboradoraRepository = {
            buscarPersonaPorId: jest.fn(async (id) => (id === ana.id ? ana : null)),
        };

        service = new PostulacionService(postulacionRepository, perfilRepository, proyectoRepository, personaColaboradoraRepository);
    });

    const postular = (datos = {}, cuerpo = {}) =>
        service.postular({ proyectoId: "proyecto-1", perfilId: "perfil-1", personaColaboradoraId: "persona-1", ...datos }, cuerpo);

    describe("postular", () => {

        it("crea una postulación pendiente, no anónima por defecto, y la guarda", async () => {
            const dto = await postular();

            expect(dto).toMatchObject({
                perfilId: "perfil-1", proyectoId: "proyecto-1", personaColaboradoraId: "persona-1",
                estado: EstadoPostulacion.PENDIENTE, esAnonima: false,
                fechaRevision: null, fechaBaja: null, origenBaja: null,
            });
            expect(dto.id).toBeDefined();
            expect(postulaciones).toHaveLength(1);
        });

        it("la persona puede elegir que su postulación sea anónima", async () => {
            expect((await postular({}, { esAnonima: true })).esAnonima).toBe(true);
        });

        it("un esAnonima que no es booleano da 422 y no guarda nada", async () => {
            await expect(postular({}, { esAnonima: "si" })).rejects.toThrow(UnprocessableEntityError);
            expect(postulaciones).toHaveLength(0);
        });

        it("alcanza con tener UNA de las habilidades requeridas", async () => {
            perfil.habilidadesRequeridas = [habilidadReact, habilidadCypress];

            await expect(postular()).resolves.toMatchObject({ estado: EstadoPostulacion.PENDIENTE });
        });

        it("sin ninguna habilidad requerida da 422 y no guarda nada", async () => {
            ana = crearPersona("persona-1", [habilidadCypress]);

            await expect(postular()).rejects.toThrow(UnprocessableEntityError);
            expect(postulaciones).toHaveLength(0);
        });

        it("las habilidades opcionales no alcanzan para postularse", async () => {
            perfil.habilidadesOpcionales = [habilidadCypress];
            ana = crearPersona("persona-1", [habilidadCypress]);

            await expect(postular()).rejects.toThrow(UnprocessableEntityError);
        });

        describe("existencia de lo que se referencia (404)", () => {
            it("el proyecto no existe", async () => {
                await expect(postular({ proyectoId: "otro" })).rejects.toThrow(NotFoundError);
            });

            it("el perfil no existe en ese proyecto (o fue eliminado)", async () => {
                await expect(postular({ perfilId: "otro" })).rejects.toThrow(NotFoundError);
            });

            it("la persona no existe", async () => {
                await expect(postular({ personaColaboradoraId: "otra" })).rejects.toThrow(NotFoundError);
            });
        });

        describe("el proyecto tiene que estar recibiendo postulaciones (409)", () => {
            it("búsqueda cerrada", async () => {
                proyecto.actualizarBusqueda({ busquedaAbierta: false });

                await expect(postular()).rejects.toThrow("no está abierta");
                expect(postulaciones).toHaveLength(0);
            });

            it("búsqueda vencida", async () => {
                proyecto.actualizarBusqueda({ busquedaAbiertaHasta: new Date(Date.now() - 1000) });

                await expect(postular()).rejects.toThrow("ya venció");
            });

            it("proyecto cerrado", async () => {
                proyecto.cerrarProyecto();

                await expect(postular()).rejects.toThrow(ConflictError);
            });
        });

        describe("historial de la persona en el proyecto", () => {
            it("si la anterior fue rechazada puede volver a postularse: se crea una nueva y la vieja queda como historial", async () => {
                const vieja = sembrar(ana, EstadoPostulacion.RECHAZADA);

                const dto = await postular();

                expect(dto.id).not.toBe(vieja.id);
                expect(postulaciones).toHaveLength(2);
                expect(vieja.estado).toBe(EstadoPostulacion.RECHAZADA);
            });

            it.each([EstadoPostulacion.PENDIENTE, EstadoPostulacion.ACEPTADA])("con una postulación %s en el mismo perfil da 409", async (estado) => {
                sembrar(ana, estado);

                await expect(postular()).rejects.toThrow("Ya tenés una postulación");
                expect(postulaciones).toHaveLength(1);
            });

            it("una activa en OTRO perfil del proyecto no lo impide", async () => {
                sembrar(ana, EstadoPostulacion.PENDIENTE, crearPerfil("perfil-2"));

                await expect(postular()).resolves.toMatchObject({ estado: EstadoPostulacion.PENDIENTE });
            });

            it("una baja en cualquier perfil del proyecto lo impide, y es permanente", async () => {
                sembrar(ana, EstadoPostulacion.BAJA, crearPerfil("perfil-2"));

                await expect(postular()).rejects.toThrow("una baja es permanente");
                expect(postulaciones).toHaveLength(1);
            });
        });

        it("si la base detecta un duplicado simultáneo (índice único) responde 409 y no un error interno", async () => {
            postulacionRepository.guardarPostulacion.mockRejectedValue(Object.assign(new Error("E11000 duplicate key"), { code: 11000 }));

            await expect(postular()).rejects.toThrow(ConflictError);
        });

        it("cualquier otro error de la base se propaga tal cual", async () => {
            const error = new Error("se cayó la base");
            postulacionRepository.guardarPostulacion.mockRejectedValue(error);

            await expect(postular()).rejects.toBe(error);
        });
    });

    describe("aceptar", () => {
        const colectivoId = "colectivo-1";

        it("acepta una pendiente del colectivo dueño y registra la revisión", async () => {
            const pendiente = sembrar(ana);

            const dto = await service.aceptar({ postulacionId: pendiente.id, colectivoId });

            expect(dto.estado).toBe(EstadoPostulacion.ACEPTADA);
            expect(dto.fechaRevision).toBeInstanceOf(Date);
            expect(postulaciones.find((p) => p.id === pendiente.id).estado).toBe(EstadoPostulacion.ACEPTADA);
        });

        it("si la fecha de cierre automático ya se cumplió (aunque el cierre todavía no corrió), no acepta: 409 y no cambia nada", async () => {
            const pendiente = sembrar(ana);
            proyecto.fechaCierreProgramada = new Date(Date.now() - 1000);

            await expect(service.aceptar({ postulacionId: pendiente.id, colectivoId })).rejects.toThrow(ConflictError);
            await expect(service.aceptar({ postulacionId: pendiente.id, colectivoId })).rejects.toThrow("fecha de cierre");

            expect(postulacionRepository.aceptarSiSiguePendiente).not.toHaveBeenCalled();
            expect(postulaciones.find((p) => p.id === pendiente.id).estado).toBe(EstadoPostulacion.PENDIENTE);
        });

        it("una fecha de cierre programada a futuro no impide aceptar", async () => {
            const pendiente = sembrar(ana);
            proyecto.programarCierre(new Date(Date.now() + 86_400_000));

            await expect(service.aceptar({ postulacionId: pendiente.id, colectivoId })).resolves.toMatchObject({ estado: EstadoPostulacion.ACEPTADA });
        });

        it("acepta con una operación atómica (solo si en la base sigue pendiente), no guardando el objeto leído", async () => {
            const pendiente = sembrar(ana);

            await service.aceptar({ postulacionId: pendiente.id, colectivoId });

            expect(postulacionRepository.aceptarSiSiguePendiente).toHaveBeenCalledWith(pendiente.id, expect.any(Date));
            expect(postulacionRepository.guardarPostulacion).not.toHaveBeenCalled();
        });

        it("si otra revisión la cambió entre que se leyó y se aceptó, responde 409 y no la pisa", async () => {
            const pendiente = sembrar(ana);
            const leerOriginal = postulacionRepository.buscarPostulacionPorId.getMockImplementation();
            // Se lee pendiente y, justo después, otra pestaña la rechaza
            postulacionRepository.buscarPostulacionPorId.mockImplementationOnce(async (id) => {
                const leida = await leerOriginal(id);
                pendiente.rechazar();
                return leida;
            });

            await expect(service.aceptar({ postulacionId: pendiente.id, colectivoId })).rejects.toThrow("ya no está pendiente");
            expect(pendiente.estado).toBe(EstadoPostulacion.RECHAZADA);
        });

        it("la postulación no existe: 404", async () => {
            await expect(service.aceptar({ postulacionId: "otra", colectivoId })).rejects.toThrow(NotFoundError);
        });

        it("otro colectivo no puede aceptar: 403, y no se modifica nada", async () => {
            const pendiente = sembrar(ana);

            await expect(service.aceptar({ postulacionId: pendiente.id, colectivoId: "colectivo-2" })).rejects.toThrow(ForbiddenError);
            await expect(service.aceptar({ postulacionId: pendiente.id, colectivoId: undefined })).rejects.toThrow(ForbiddenError);
            expect(pendiente.estado).toBe(EstadoPostulacion.PENDIENTE);
            expect(postulacionRepository.guardarPostulacion).not.toHaveBeenCalled();
        });

        it("el proyecto fue eliminado: 404", async () => {
            const pendiente = sembrar(ana);
            proyectoRepository.buscarProyectoPorId.mockResolvedValue(null);

            await expect(service.aceptar({ postulacionId: pendiente.id, colectivoId })).rejects.toThrow(NotFoundError);
        });

        describe("límite de colaboraciones del perfil", () => {
            it("con el cupo completo no se puede aceptar más: 409", async () => {
                perfil = crearPerfil("perfil-1", 1);
                sembrar(crearPersona("persona-2", [habilidadReact]), EstadoPostulacion.ACEPTADA);
                const pendiente = sembrar(ana);

                await expect(service.aceptar({ postulacionId: pendiente.id, colectivoId })).rejects.toThrow("límite");
                expect(pendiente.estado).toBe(EstadoPostulacion.PENDIENTE);
                expect(postulacionRepository.guardarPostulacion).not.toHaveBeenCalled();
            });

            it("con un lugar libre se puede aceptar la última", async () => {
                perfil = crearPerfil("perfil-1", 2);
                sembrar(crearPersona("persona-2", [habilidadReact]), EstadoPostulacion.ACEPTADA);
                const pendiente = sembrar(ana);

                await expect(service.aceptar({ postulacionId: pendiente.id, colectivoId })).resolves.toMatchObject({ estado: EstadoPostulacion.ACEPTADA });
            });

            it("una baja libera el cupo: ya no cuenta como aceptada", async () => {
                perfil = crearPerfil("perfil-1", 1);
                sembrar(crearPersona("persona-2", [habilidadReact]), EstadoPostulacion.BAJA);
                const pendiente = sembrar(ana);

                await expect(service.aceptar({ postulacionId: pendiente.id, colectivoId })).resolves.toMatchObject({ estado: EstadoPostulacion.ACEPTADA });
            });

            it("sin límite acepta todas las que lleguen", async () => {
                for (let i = 0; i < 5; i++) sembrar(crearPersona(`otra-${i}`, [habilidadReact]), EstadoPostulacion.ACEPTADA);
                const pendiente = sembrar(ana);

                await expect(service.aceptar({ postulacionId: pendiente.id, colectivoId })).resolves.toMatchObject({ estado: EstadoPostulacion.ACEPTADA });
            });

            it("el límite se cuenta solo en el perfil de la postulación, no en otros del proyecto", async () => {
                perfil = crearPerfil("perfil-1", 1);
                sembrar(crearPersona("persona-2", [habilidadReact]), EstadoPostulacion.ACEPTADA, crearPerfil("perfil-2"));
                const pendiente = sembrar(ana);

                await expect(service.aceptar({ postulacionId: pendiente.id, colectivoId })).resolves.toMatchObject({ estado: EstadoPostulacion.ACEPTADA });
            });

            it("el mensaje dice que se alcanzó el límite y cuántas hay (Caso 1 de la evaluación)", async () => {
                perfil = crearPerfil("perfil-1", 1);
                sembrar(crearPersona("persona-2", [habilidadReact]), EstadoPostulacion.ACEPTADA);
                const pendiente = sembrar(ana);

                await expect(service.aceptar({ postulacionId: pendiente.id, colectivoId }))
                    .rejects.toThrow("Se alcanzó el límite de colaboraciones para este perfil (1 de 1)");
            });
        });

        describe("aceptaciones simultáneas (Caso 1 de la evaluación): nunca se supera el límite", () => {
            const aceptadasDelPerfil = () => postulaciones.filter((p) => idDe(p.perfil) === "perfil-1" && p.estaAceptada()).length;

            it("en orden: se acepta a Nube y, desde otra pestaña, a Pampa → la segunda da 409 y Pampa sigue pendiente", async () => {
                perfil = crearPerfil("perfil-1", 1);
                const nube = sembrar(crearPersona("persona-nube", [habilidadReact]));
                const pampa = sembrar(crearPersona("persona-pampa", [habilidadReact]));

                await service.aceptar({ postulacionId: nube.id, colectivoId });
                await expect(service.aceptar({ postulacionId: pampa.id, colectivoId })).rejects.toThrow("Se alcanzó el límite");

                expect(postulaciones.find((p) => p.id === pampa.id).estado).toBe(EstadoPostulacion.PENDIENTE);
                expect(aceptadasDelPerfil()).toBe(1);
            });

            it("si al contar DESPUÉS de aceptar hay más que el límite, deshace la aceptación y responde 409", async () => {
                perfil = crearPerfil("perfil-1", 1);
                // Otra aceptación entró entre el control previo y la escritura: el control previo todavía ve 0
                sembrar(crearPersona("persona-2", [habilidadReact]), EstadoPostulacion.ACEPTADA);
                const pendiente = sembrar(ana);
                postulacionRepository.contarAceptadasDePerfil.mockResolvedValueOnce(0);

                await expect(service.aceptar({ postulacionId: pendiente.id, colectivoId })).rejects.toThrow("Se alcanzó el límite");

                expect(postulacionRepository.deshacerAceptacion).toHaveBeenCalledWith(pendiente.id);
                expect(postulaciones.find((p) => p.id === pendiente.id).estado).toBe(EstadoPostulacion.PENDIENTE);
                expect(postulaciones.find((p) => p.id === pendiente.id).fechaRevision).toBeNull();
                expect(aceptadasDelPerfil()).toBe(1);
            });

            it("dos aceptaciones a la vez con un solo cupo: como mucho queda una aceptada, y las rechazadas avisan del límite", async () => {
                perfil = crearPerfil("perfil-1", 1);
                const nube = sembrar(crearPersona("persona-nube", [habilidadReact]));
                const pampa = sembrar(crearPersona("persona-pampa", [habilidadReact]));

                const resultados = await Promise.allSettled([
                    service.aceptar({ postulacionId: nube.id, colectivoId }),
                    service.aceptar({ postulacionId: pampa.id, colectivoId }),
                ]);

                expect(aceptadasDelPerfil()).toBeLessThanOrEqual(1);
                const fallidas = resultados.filter((r) => r.status === "rejected");
                expect(fallidas.length).toBeGreaterThanOrEqual(1);
                fallidas.forEach((r) => expect(r.reason.message).toMatch("Se alcanzó el límite"));
            });

            it("sin límite no hace falta volver a contar ni deshacer nada", async () => {
                const pendiente = sembrar(ana);

                await service.aceptar({ postulacionId: pendiente.id, colectivoId });

                expect(postulacionRepository.contarAceptadasDePerfil).not.toHaveBeenCalled();
                expect(postulacionRepository.deshacerAceptacion).not.toHaveBeenCalled();
            });
        });

        it("aunque la búsqueda ya se haya cerrado o vencido se puede aceptar una pendiente (el proyecto sigue publicado)", async () => {
            const pendiente = sembrar(ana);
            proyecto.actualizarBusqueda({ busquedaAbierta: false });

            await expect(service.aceptar({ postulacionId: pendiente.id, colectivoId })).resolves.toMatchObject({ estado: EstadoPostulacion.ACEPTADA });
        });

        it.each([EstadoPostulacion.ACEPTADA, EstadoPostulacion.RECHAZADA, EstadoPostulacion.BAJA])("una postulación %s no se puede aceptar (409), sin consultar el cupo", async (estado) => {
            const existente = sembrar(ana, estado);

            await expect(service.aceptar({ postulacionId: existente.id, colectivoId })).rejects.toThrow(ConflictError);
            expect(postulacionRepository.contarAceptadasDePerfil).not.toHaveBeenCalled();
            expect(existente.estado).toBe(estado);
        });
    });

    describe("rechazar", () => {
        const colectivoId = "colectivo-1";

        it("rechaza una pendiente del colectivo dueño y registra la revisión", async () => {
            const pendiente = sembrar(ana);

            const dto = await service.rechazar({ postulacionId: pendiente.id, colectivoId });

            expect(dto.estado).toBe(EstadoPostulacion.RECHAZADA);
            expect(dto.fechaRevision).toBeInstanceOf(Date);
            expect(postulacionRepository.guardarPostulacion).toHaveBeenCalledWith(expect.objectContaining({ id: pendiente.id }));
        });

        it("rechazar no consulta el cupo del perfil", async () => {
            const pendiente = sembrar(ana);

            await service.rechazar({ postulacionId: pendiente.id, colectivoId });

            expect(postulacionRepository.contarAceptadasDePerfil).not.toHaveBeenCalled();
        });

        it("la postulación no existe: 404", async () => {
            await expect(service.rechazar({ postulacionId: "otra", colectivoId })).rejects.toThrow(NotFoundError);
        });

        it("otro colectivo no puede rechazar: 403", async () => {
            const pendiente = sembrar(ana);

            await expect(service.rechazar({ postulacionId: pendiente.id, colectivoId: "colectivo-2" })).rejects.toThrow(ForbiddenError);
            expect(pendiente.estado).toBe(EstadoPostulacion.PENDIENTE);
        });

        it.each([EstadoPostulacion.ACEPTADA, EstadoPostulacion.RECHAZADA, EstadoPostulacion.BAJA])("una postulación %s no se puede rechazar (409)", async (estado) => {
            const existente = sembrar(ana, estado);

            await expect(service.rechazar({ postulacionId: existente.id, colectivoId })).rejects.toThrow(ConflictError);
            expect(existente.estado).toBe(estado);
        });
    });

    describe("retirarPostulacion (baja por la persona)", () => {
        const personaColaboradoraId = "persona-1";

        it.each([EstadoPostulacion.PENDIENTE, EstadoPostulacion.ACEPTADA])("la persona puede retirar una postulación %s: queda de baja con origen persona", async (estado) => {
            const existente = sembrar(ana, estado);

            const dto = await service.retirarPostulacion({ postulacionId: existente.id, personaColaboradoraId });

            expect(dto).toMatchObject({ estado: EstadoPostulacion.BAJA, origenBaja: OrigenBaja.PERSONA_COLABORADORA });
            expect(dto.fechaBaja).toBeInstanceOf(Date);
            expect(postulacionRepository.guardarPostulacion).toHaveBeenCalledWith(expect.objectContaining({ id: existente.id }));
        });

        it("la postulación no existe: 404", async () => {
            await expect(service.retirarPostulacion({ postulacionId: "otra", personaColaboradoraId })).rejects.toThrow(NotFoundError);
        });

        it("otra persona no puede retirar la postulación: 403", async () => {
            const existente = sembrar(ana);

            await expect(service.retirarPostulacion({ postulacionId: existente.id, personaColaboradoraId: "persona-2" })).rejects.toThrow(ForbiddenError);
            await expect(service.retirarPostulacion({ postulacionId: existente.id, personaColaboradoraId: undefined })).rejects.toThrow(ForbiddenError);
            expect(existente.estado).toBe(EstadoPostulacion.PENDIENTE);
        });

        it.each([EstadoPostulacion.RECHAZADA, EstadoPostulacion.BAJA])("una postulación %s no se puede retirar (409)", async (estado) => {
            const existente = sembrar(ana, estado);

            await expect(service.retirarPostulacion({ postulacionId: existente.id, personaColaboradoraId })).rejects.toThrow(ConflictError);
        });

        it("tras retirarse no puede volver a postularse al proyecto", async () => {
            const existente = sembrar(ana);
            await service.retirarPostulacion({ postulacionId: existente.id, personaColaboradoraId });

            await expect(postular()).rejects.toThrow("una baja es permanente");
        });
    });

    describe("desasociarPersona (baja por el colectivo)", () => {
        const colectivoId = "colectivo-1";

        it("el colectivo dueño da de baja a una persona aceptada: origen colectivo", async () => {
            const aceptada = sembrar(ana, EstadoPostulacion.ACEPTADA);

            const dto = await service.desasociarPersona({ postulacionId: aceptada.id, colectivoId });

            expect(dto).toMatchObject({ estado: EstadoPostulacion.BAJA, origenBaja: OrigenBaja.COLECTIVO });
            expect(postulacionRepository.guardarPostulacion).toHaveBeenCalledWith(expect.objectContaining({ id: aceptada.id }));
        });

        it("la postulación no existe: 404", async () => {
            await expect(service.desasociarPersona({ postulacionId: "otra", colectivoId })).rejects.toThrow(NotFoundError);
        });

        it("otro colectivo no puede desasociar: 403", async () => {
            const aceptada = sembrar(ana, EstadoPostulacion.ACEPTADA);

            await expect(service.desasociarPersona({ postulacionId: aceptada.id, colectivoId: "colectivo-2" })).rejects.toThrow(ForbiddenError);
            expect(aceptada.estado).toBe(EstadoPostulacion.ACEPTADA);
        });

        it("una pendiente no se desasocia: el colectivo tiene que rechazarla (409)", async () => {
            const pendiente = sembrar(ana);

            await expect(service.desasociarPersona({ postulacionId: pendiente.id, colectivoId })).rejects.toThrow("rechazarla");
            expect(pendiente.estado).toBe(EstadoPostulacion.PENDIENTE);
        });

        it.each([EstadoPostulacion.RECHAZADA, EstadoPostulacion.BAJA])("una postulación %s no se puede desasociar (409)", async (estado) => {
            const existente = sembrar(ana, estado);

            await expect(service.desasociarPersona({ postulacionId: existente.id, colectivoId })).rejects.toThrow(ConflictError);
        });

        it("al desasociar se libera el cupo del perfil", async () => {
            perfil = crearPerfil("perfil-1", 1);
            const aceptada = sembrar(ana, EstadoPostulacion.ACEPTADA);
            const otra = sembrar(crearPersona("persona-2", [habilidadReact]));
            await expect(service.aceptar({ postulacionId: otra.id, colectivoId })).rejects.toThrow("límite");

            await service.desasociarPersona({ postulacionId: aceptada.id, colectivoId });

            await expect(service.aceptar({ postulacionId: otra.id, colectivoId })).resolves.toMatchObject({ estado: EstadoPostulacion.ACEPTADA });
        });
    });

    describe("listarPostulacionesDePerfil", () => {
        const colectivoId = "colectivo-1";

        it("lista las postulaciones del perfil sanitizando datos sensibles (sin medios de contacto)", async () => {
            sembrar(ana);
            const resultado = await service.listarPostulacionesDePerfil({
                proyectoId: proyecto.id,
                perfilId: perfil.id,
                colectivoId,
            });

            expect(resultado).toHaveLength(1);
            expect(resultado[0].colaborador).toBeDefined();
            expect(resultado[0].colaborador.nombre).toBe("Persona");
            expect(resultado[0].colaborador.mediosDeContacto).toBeUndefined();
        });

        it("incluye las habilidades de la persona con su título, para que el colectivo decida", async () => {
            sembrar(ana);

            const [postulacion] = await service.listarPostulacionesDePerfil({ proyectoId: proyecto.id, perfilId: perfil.id, colectivoId });

            expect(postulacion.colaborador.habilidades).toEqual([
                { codigo: "react", titulo: "Desarrollo Web React", descripcion: undefined },
            ]);
        });

        it("rechaza si el proyecto no pertenece al colectivo (403)", async () => {
            await expect(service.listarPostulacionesDePerfil({
                proyectoId: proyecto.id,
                perfilId: perfil.id,
                colectivoId: "otro-colectivo",
            })).rejects.toThrow(ForbiddenError);
        });

        it("rechaza si el proyecto no existe (404)", async () => {
            await expect(service.listarPostulacionesDePerfil({
                proyectoId: "inexistente",
                perfilId: perfil.id,
                colectivoId,
            })).rejects.toThrow(NotFoundError);
        });

        it("rechaza si el perfil no existe en el proyecto (404)", async () => {
            await expect(service.listarPostulacionesDePerfil({
                proyectoId: proyecto.id,
                perfilId: "perfil-inexistente",
                colectivoId,
            })).rejects.toThrow(NotFoundError);
        });
    });

    describe("toDTO", () => {
        it("expone solo ids y datos de la postulación, nunca datos de la persona", () => {
            const postulacion = sembrar(ana);

            const dto = PostulacionService.toDTO(postulacion);

            expect(Object.keys(dto).sort()).toEqual([
                "esAnonima", "estado", "fechaBaja", "fechaPostulacion", "fechaRevision", "id",
                "origenBaja", "perfilId", "personaColaboradoraId", "proyectoId",
            ]);
        });
    });
});

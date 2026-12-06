import { jest } from "@jest/globals";
import { ContactoService } from "../../services/Contacto.service.js";
import { PersonaColaboradora } from "../../domain/PersonaColaboradora.js";
import { MedioDeContacto, TipoMedioContacto } from "../../domain/MedioDeContacto.js";
import { Postulacion, EstadoPostulacion, OrigenBaja } from "../../domain/Postulacion.js";
import { NotFoundError } from "../../errors/NotFoundError.js";
import { ForbiddenError } from "../../errors/ForbiddenError.js";

describe("ContactoService", () => {

    const COLECTIVO = "colectivo-1";
    const OTRO_COLECTIVO = "colectivo-2";

    // Un perfil de un proyecto del colectivo indicado: es lo que mira la regla de acceso
    const perfilDe = (colectivoId, proyectoId = `proyecto-de-${colectivoId}`) =>
        ({ id: `perfil-${proyectoId}`, proyecto: { id: proyectoId, colectivo: { id: colectivoId } } });

    let ana;
    let postulacionesDeAna;
    let personaColaboradoraRepository;
    let postulacionRepository;
    let service;

    const postulacion = (estado, { colectivoId = COLECTIVO, esAnonima = false } = {}) => {
        const nueva = new Postulacion({ perfil: perfilDe(colectivoId), personaColaboradora: ana, esAnonima });
        if (estado === EstadoPostulacion.ACEPTADA || estado === EstadoPostulacion.BAJA) nueva.aceptar();
        if (estado === EstadoPostulacion.RECHAZADA) nueva.rechazar();
        if (estado === EstadoPostulacion.BAJA) nueva.darDeBaja(OrigenBaja.PERSONA_COLABORADORA);
        postulacionesDeAna.push(nueva);
        return nueva;
    };

    const consultar = (colectivoId = COLECTIVO, personaColaboradoraId = "persona-1") =>
        service.obtenerDatosDeContacto({ personaColaboradoraId, colectivoId });

    beforeEach(() => {
        ana = new PersonaColaboradora({
            nombre: "Ana",
            apellido: "Gómez",
            nombreFantasia: "anag",
            presentacion: "Desarrolladora web",
            mediosDeContacto: [
                new MedioDeContacto({ tipo: TipoMedioContacto.EMAIL, valor: "ana@example.org" }),
                new MedioDeContacto({ tipo: TipoMedioContacto.WHATSAPP, valor: "+5491112345678" }),
            ],
        });
        ana.id = "persona-1";
        postulacionesDeAna = [];

        // Los repositorios reales usan MongoDB: acá se reemplazan por versiones en memoria
        personaColaboradoraRepository = { buscarPersonaPorId: jest.fn(async (id) => (id === ana.id ? ana : null)) };
        postulacionRepository = { buscarDePersona: jest.fn(async () => postulacionesDeAna) };

        service = new ContactoService(personaColaboradoraRepository, postulacionRepository);
    });

    describe("con acceso: el colectivo aceptó una postulación de la persona", () => {

        it("devuelve sus datos de contacto", async () => {
            postulacion(EstadoPostulacion.ACEPTADA);

            const datos = await consultar();

            expect(datos).toEqual({
                id: "persona-1",
                nombreFantasia: "anag",
                nombre: "Ana",
                apellido: "Gómez",
                mediosDeContacto: [
                    { tipo: TipoMedioContacto.EMAIL, valor: "ana@example.org" },
                    { tipo: TipoMedioContacto.WHATSAPP, valor: "+5491112345678" },
                ],
            });
        });

        it("carga las postulaciones de esa persona para decidir el acceso", async () => {
            postulacion(EstadoPostulacion.ACEPTADA);

            await consultar();

            expect(postulacionRepository.buscarDePersona).toHaveBeenCalledWith("persona-1");
        });

        it("una postulación anónima aceptada también da acceso: lo anónimo es para lo público, no para quien la aceptó", async () => {
            postulacion(EstadoPostulacion.ACEPTADA, { esAnonima: true });

            await expect(consultar()).resolves.toMatchObject({ id: "persona-1" });
        });

        it("alcanza con estar aceptada en uno de los proyectos del colectivo, aunque tenga otras pendientes o rechazadas", async () => {
            postulacion(EstadoPostulacion.PENDIENTE);
            postulacion(EstadoPostulacion.RECHAZADA);
            postulacion(EstadoPostulacion.ACEPTADA);

            await expect(consultar()).resolves.toMatchObject({ id: "persona-1" });
        });

        it("un dato que la persona no cargó sale como null, para que la respuesta tenga siempre la misma forma", async () => {
            ana.nombreFantasia = undefined;
            postulacion(EstadoPostulacion.ACEPTADA);

            const datos = await consultar();

            expect(datos).toHaveProperty("nombreFantasia", null);
            expect(JSON.parse(JSON.stringify(datos))).toHaveProperty("nombreFantasia", null);
        });

        it("una persona sin medios de contacto devuelve la lista vacía", async () => {
            ana.mediosDeContacto = [];
            postulacion(EstadoPostulacion.ACEPTADA);

            expect((await consultar()).mediosDeContacto).toEqual([]);
        });

        it("no expone nada más que los datos de contacto (ni habilidades, ni postulaciones, ni notificaciones)", async () => {
            postulacion(EstadoPostulacion.ACEPTADA);

            expect(Object.keys(await consultar()).sort()).toEqual(["apellido", "id", "mediosDeContacto", "nombre", "nombreFantasia"]);
        });
    });

    describe("sin acceso: 403", () => {

        it("si la persona nunca se postuló a un proyecto del colectivo", async () => {
            await expect(consultar()).rejects.toThrow(ForbiddenError);
        });

        it.each([EstadoPostulacion.PENDIENTE, EstadoPostulacion.RECHAZADA])("si su postulación está %s", async (estado) => {
            postulacion(estado);

            await expect(consultar()).rejects.toThrow(ForbiddenError);
        });

        it("si estaba aceptada pero se dio de baja: el colectivo pierde el acceso", async () => {
            postulacion(EstadoPostulacion.BAJA);

            await expect(consultar()).rejects.toThrow(ForbiddenError);
        });

        it("si fue aceptada por OTRO colectivo", async () => {
            postulacion(EstadoPostulacion.ACEPTADA, { colectivoId: OTRO_COLECTIVO });

            await expect(consultar()).rejects.toThrow(ForbiddenError);
        });

        it("si no se indica qué colectivo consulta", async () => {
            postulacion(EstadoPostulacion.ACEPTADA);

            // Se llama directo al service: consultar(undefined) tomaría el colectivo por defecto
            await expect(service.obtenerDatosDeContacto({ personaColaboradoraId: "persona-1", colectivoId: undefined }))
                .rejects.toThrow(ForbiddenError);
        });

        it("el mensaje explica cuándo se comparten los datos", async () => {
            await expect(consultar()).rejects.toThrow("recién cuando");
        });
    });

    describe("la persona no existe: 404", () => {

        it("responde 404 sin consultar sus postulaciones", async () => {
            await expect(consultar(COLECTIVO, "otra")).rejects.toThrow(NotFoundError);
            expect(postulacionRepository.buscarDePersona).not.toHaveBeenCalled();
        });
    });
});

import { jest } from "@jest/globals";
import mongoose from "mongoose";
import { PostulacionRepository } from "../../repository/Postulacion.repository.js";
import { PostulacionModel } from "../../schemas/postulacionSchema.js";
import { EstadoPostulacion, OrigenBaja } from "../../domain/Postulacion.js";

const id = () => new mongoose.Types.ObjectId().toString();

describe("PostulacionRepository", () => {

    let Modelo;
    let consulta;
    let repository;

    beforeEach(() => {
        // El repositorio real usa MongoDB: acá se reemplaza el modelo por uno falso
        consulta = { populate: jest.fn(async () => []) };

        Modelo = class {
            constructor(datos) { Object.assign(this, datos); }
            async save() { this.guardado = true; return this; }
        };
        Modelo.findById = jest.fn(() => consulta);
        Modelo.find = jest.fn(() => consulta);
        Modelo.countDocuments = jest.fn(async () => 0);
        Modelo.updateMany = jest.fn(async () => ({ modifiedCount: 2 }));
        Modelo.findOneAndUpdate = jest.fn(async () => null);

        repository = new PostulacionRepository(Modelo);
    });

    describe("guardarPostulacion", () => {
        it("guarda una postulación nueva y la devuelve", async () => {
            const guardada = await repository.guardarPostulacion({ estado: EstadoPostulacion.PENDIENTE });

            expect(guardada.guardado).toBe(true);
            expect(guardada.estado).toBe(EstadoPostulacion.PENDIENTE);
        });

        it("si ya es un documento del modelo, lo guarda sin crear otro", async () => {
            const documento = new Modelo({ estado: EstadoPostulacion.ACEPTADA });

            expect(await repository.guardarPostulacion(documento)).toBe(documento);
        });
    });

    describe("buscarPostulacionPorId", () => {
        it("busca por id y trae a la persona", async () => {
            const unId = id();

            await repository.buscarPostulacionPorId(unId);

            expect(Modelo.findById).toHaveBeenCalledWith(unId);
            expect(consulta.populate).toHaveBeenCalledWith("personaColaboradora");
        });

        it("un id con formato inválido da null sin consultar la base", async () => {
            expect(await repository.buscarPostulacionPorId("no-es-un-id")).toBeNull();
            expect(Modelo.findById).not.toHaveBeenCalled();
        });
    });

    describe("buscarDePersonaEnProyecto", () => {
        it("trae el historial de la persona en el proyecto, en cualquier estado y perfil", async () => {
            const persona = id();
            const proyecto = id();
            const historial = [{ estado: EstadoPostulacion.RECHAZADA }];
            Modelo.find.mockResolvedValue(historial);

            const resultado = await repository.buscarDePersonaEnProyecto(persona, proyecto);

            expect(Modelo.find).toHaveBeenCalledWith({ personaColaboradora: persona, proyecto });
            expect(resultado).toBe(historial);
        });

        it("con ids de formato inválido devuelve una lista vacía sin consultar la base", async () => {
            expect(await repository.buscarDePersonaEnProyecto("x", id())).toEqual([]);
            expect(await repository.buscarDePersonaEnProyecto(id(), "x")).toEqual([]);
            expect(Modelo.find).not.toHaveBeenCalled();
        });
    });

    describe("transiciones atómicas de la aceptación", () => {
        const fecha = new Date("2026-11-10T10:00:00Z");

        it("aceptarSiSiguePendiente solo cambia la postulación si en la base sigue PENDIENTE, en una sola operación", async () => {
            const aceptada = { id: "p1", estado: EstadoPostulacion.ACEPTADA };
            Modelo.findOneAndUpdate.mockResolvedValue(aceptada);

            const resultado = await repository.aceptarSiSiguePendiente("p1", fecha);

            expect(Modelo.findOneAndUpdate).toHaveBeenCalledWith(
                { _id: "p1", estado: EstadoPostulacion.PENDIENTE },
                { estado: EstadoPostulacion.ACEPTADA, fechaRevision: fecha },
                { returnDocument: "after" },
            );
            expect(resultado).toBe(aceptada);
        });

        it("aceptarSiSiguePendiente devuelve null si ya no estaba pendiente (otra revisión llegó antes)", async () => {
            expect(await repository.aceptarSiSiguePendiente("p1", fecha)).toBeNull();
        });

        it("deshacerAceptacion solo vuelve a PENDIENTE una que sigue ACEPTADA, y le borra la fecha de revisión", async () => {
            await repository.deshacerAceptacion("p1");

            expect(Modelo.findOneAndUpdate).toHaveBeenCalledWith(
                { _id: "p1", estado: EstadoPostulacion.ACEPTADA },
                { estado: EstadoPostulacion.PENDIENTE, fechaRevision: null },
                { returnDocument: "after" },
            );
        });
    });

    describe("contarAceptadasDePerfil", () => {
        it("cuenta solo las aceptadas del perfil: las bajas y las rechazadas no ocupan cupo", async () => {
            Modelo.countDocuments.mockResolvedValue(3);

            const cantidad = await repository.contarAceptadasDePerfil("perfil-1");

            expect(Modelo.countDocuments).toHaveBeenCalledWith({ perfil: "perfil-1", estado: EstadoPostulacion.ACEPTADA });
            expect(cantidad).toBe(3);
        });
    });

    describe("buscarDePerfil", () => {
        it("trae las postulaciones del perfil, más nuevas primero, con la persona y sus habilidades resueltas", async () => {
            const perfilId = id();
            consulta.sort = jest.fn(() => consulta);

            await repository.buscarDePerfil(perfilId);

            expect(Modelo.find).toHaveBeenCalledWith({ perfil: perfilId });
            expect(consulta.sort).toHaveBeenCalledWith({ fechaPostulacion: -1 });
            // Sin el populate anidado las habilidades llegan como ids y el colectivo las ve vacías
            expect(consulta.populate).toHaveBeenCalledWith({ path: "personaColaboradora", populate: { path: "habilidades" } });
        });

        it("con un id inválido devuelve una lista vacía sin consultar la base", async () => {
            expect(await repository.buscarDePerfil("no-es-un-id")).toEqual([]);
            expect(Modelo.find).not.toHaveBeenCalled();
        });
    });

    describe("buscarAceptadasDeProyecto", () => {
        it("trae solo las aceptadas del proyecto, con la persona, en la forma que usa ProyectoService", async () => {
            const persona = { id: "persona-1", nombreFantasia: "Ana" };
            consulta.populate.mockResolvedValue([
                { perfil: "perfil-1", esAnonima: false, personaColaboradora: persona, estado: EstadoPostulacion.ACEPTADA },
                { perfil: "perfil-2", esAnonima: true, personaColaboradora: persona, estado: EstadoPostulacion.ACEPTADA },
            ]);

            const aceptadas = await repository.buscarAceptadasDeProyecto("proyecto-1");

            expect(Modelo.find).toHaveBeenCalledWith({ proyecto: "proyecto-1", estado: EstadoPostulacion.ACEPTADA });
            expect(consulta.populate).toHaveBeenCalledWith("personaColaboradora");
            expect(aceptadas).toEqual([
                { perfilId: "perfil-1", esAnonima: false, personaColaboradora: persona },
                { perfilId: "perfil-2", esAnonima: true, personaColaboradora: persona },
            ]);
        });
    });

    describe("buscarColaboracionesDeProyectos", () => {

        it("busca las aceptadas y las bajas de postulaciones que habían sido aceptadas (con fecha de revisión) de esos proyectos", async () => {
            consulta.select = jest.fn(() => consulta);
            const proyectos = [id(), id()];

            await repository.buscarColaboracionesDeProyectos(proyectos);

            expect(Modelo.find).toHaveBeenCalledWith({
                proyecto: { $in: proyectos },
                $or: [
                    { estado: EstadoPostulacion.ACEPTADA },
                    { estado: EstadoPostulacion.BAJA, fechaRevision: { $ne: null } },
                ],
            });
        });

        it("no trae a la persona: la línea de tiempo es pública", async () => {
            consulta.select = jest.fn(() => consulta);

            await repository.buscarColaboracionesDeProyectos([id()]);

            const campos = consulta.select.mock.calls[0][0].split(" ");
            expect(campos).toEqual(expect.arrayContaining(["proyecto", "perfil", "estado", "fechaRevision", "fechaBaja", "origenBaja"]));
            expect(campos).not.toContain("personaColaboradora");
            expect(campos).not.toContain("esAnonima");
            expect(consulta.populate).toHaveBeenCalledWith({ path: "perfil", select: "nombre" });
        });

        it("sin proyectos devuelve una lista vacía sin consultar la base", async () => {
            expect(await repository.buscarColaboracionesDeProyectos([])).toEqual([]);
            expect(Modelo.find).not.toHaveBeenCalled();
        });
    });

    describe("rechazar pendientes", () => {
        const ahora = new Date("2026-11-10T10:00:00Z");

        it("de un perfil: solo toca las pendientes, las pasa a rechazadas con fecha de revisión y devuelve cuántas fueron", async () => {
            const cantidad = await repository.rechazarPendientesDePerfil("perfil-1", ahora);

            expect(Modelo.updateMany).toHaveBeenCalledWith(
                { perfil: "perfil-1", estado: EstadoPostulacion.PENDIENTE },
                { estado: EstadoPostulacion.RECHAZADA, fechaRevision: ahora },
            );
            expect(cantidad).toBe(2);
        });

        it("de un proyecto: filtra por el proyecto, sin pasar por sus perfiles", async () => {
            await repository.rechazarPendientesDeProyecto("proyecto-1", ahora);

            expect(Modelo.updateMany).toHaveBeenCalledWith(
                { proyecto: "proyecto-1", estado: EstadoPostulacion.PENDIENTE },
                { estado: EstadoPostulacion.RECHAZADA, fechaRevision: ahora },
            );
        });
    });
});

// Valida el schema real de Mongoose sin conectarse a la base (validateSync no consulta nada)
describe("Schema de Postulacion", () => {
    const datosValidos = () => ({ perfil: id(), proyecto: id(), personaColaboradora: id() });

    it("una postulación con perfil, proyecto y persona es válida y arranca pendiente, no anónima y sin baja", () => {
        const documento = new PostulacionModel(datosValidos());

        expect(documento.validateSync()).toBeUndefined();
        expect(documento.estado).toBe(EstadoPostulacion.PENDIENTE);
        expect(documento.esAnonima).toBe(false);
        expect(documento.origenBaja).toBeNull();
        expect(documento.fechaRevision).toBeNull();
    });

    it.each(["perfil", "proyecto", "personaColaboradora"])("falta %s: es inválida", (campo) => {
        const datos = datosValidos();
        delete datos[campo];

        expect(new PostulacionModel(datos).validateSync().errors[campo]).toBeDefined();
    });

    it("rechaza un estado o un origen de baja que no existen", () => {
        const errores = new PostulacionModel({ ...datosValidos(), estado: "Inventado", origenBaja: "Alguien" }).validateSync().errors;

        expect(errores.estado).toBeDefined();
        expect(errores.origenBaja).toBeDefined();
    });

    it("acepta una baja con su origen", () => {
        const documento = new PostulacionModel({ ...datosValidos(), estado: EstadoPostulacion.BAJA, origenBaja: OrigenBaja.COLECTIVO });

        expect(documento.validateSync()).toBeUndefined();
    });

    it("los documentos leídos conservan los métodos del dominio", () => {
        const documento = new PostulacionModel(datosValidos());

        expect(documento.estaPendiente()).toBe(true);
        documento.aceptar();
        expect(documento.estaAceptada()).toBe(true);
    });

    it("la base no deja dos postulaciones activas de la misma persona al mismo perfil, pero sí varias rechazadas o con baja", () => {
        const unico = PostulacionModel.schema.indexes().find(([campos, opciones]) => opciones.unique && campos.perfil && campos.personaColaboradora);

        expect(unico).toBeDefined();
        expect(unico[1].partialFilterExpression).toEqual({ estado: { $in: [EstadoPostulacion.PENDIENTE, EstadoPostulacion.ACEPTADA] } });
    });
});

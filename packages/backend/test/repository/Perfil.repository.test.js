import { jest } from "@jest/globals";
import { PerfilRepository } from "../../repository/Perfil.repository.js";

const ACTIVO = { eliminado: { $ne: true } };

describe("PerfilRepository: baja lógica", () => {

    let Modelo;
    let consulta;
    let repository;

    beforeEach(() => {
        // El repositorio real usa MongoDB: acá se reemplaza el modelo por uno falso
        consulta = { populate: jest.fn(async () => []) };

        Modelo = class {
            constructor(datos) { Object.assign(this, datos); }
            async save() { this.guardado = true; return this; }
            async populate(campos) { this.poblado = campos; return this; }
        };
        Modelo.findOne = jest.fn(() => consulta);
        Modelo.find = jest.fn(() => consulta);
        Modelo.findOneAndUpdate = jest.fn(async () => null);
        Modelo.updateMany = jest.fn(async () => ({ modifiedCount: 2 }));

        repository = new PerfilRepository(Modelo);
    });

    it("buscarPerfilPorId solo busca entre los no eliminados", async () => {
        await repository.buscarPerfilPorId("f1");

        expect(Modelo.findOne).toHaveBeenCalledWith({ _id: "f1", ...ACTIVO });
    });

    it("buscarPerfilDeProyecto solo busca entre los no eliminados", async () => {
        await repository.buscarPerfilDeProyecto("p1", "f1");

        expect(Modelo.findOne).toHaveBeenCalledWith({ _id: "f1", proyecto: "p1", ...ACTIVO });
    });

    it("listarPerfilesPorProyecto solo lista los no eliminados", async () => {
        await repository.listarPerfilesPorProyecto("p1");

        expect(Modelo.find).toHaveBeenCalledWith({ proyecto: "p1", ...ACTIVO });
    });

    describe("buscarPerfilesConAlgunaRequerida", () => {

        it("alcanza con que el perfil pida alguna de las habilidades, y solo considera perfiles no eliminados", async () => {
            await repository.buscarPerfilesConAlgunaRequerida(["h1", "h2"]);

            expect(Modelo.find).toHaveBeenCalledWith({
                habilidadesRequeridas: { $in: ["h1", "h2"] },
                ...ACTIVO,
            });
        });

        it("filtra por unidad de compromiso y por modalidad sobre el perfil", async () => {
            await repository.buscarPerfilesConAlgunaRequerida(["h1"], { unidadCompromiso: "Horas mensuales", modalidad: "Gratuita" });

            expect(Modelo.find).toHaveBeenCalledWith({
                habilidadesRequeridas: { $in: ["h1"] },
                ...ACTIVO,
                unidadCompromiso: "Horas mensuales",
                modalidadesColaboracion: "Gratuita",
            });
        });

        it("el texto se busca en el título o la descripción del proyecto, escapado y sin pisar la condición de la búsqueda abierta", async () => {
            await repository.buscarPerfilesConAlgunaRequerida(["h1"], { texto: "mapa (beta)" });

            const proyecto = consulta.populate.mock.calls[0][0].find((p) => p.path === "proyecto");
            expect(proyecto.match.$or).toHaveLength(2);
            const [{ $or: [{ titulo }, { descripcion }] }] = proyecto.match.$and;
            expect(titulo.source).toBe("mapa \\(beta\\)");
            expect(titulo.flags).toBe("i");
            expect(descripcion.test("Un MAPA (BETA) de comedores")).toBe(true);
        });

        it("el proyecto que se puebla tiene que estar publicado, no eliminado y recibiendo postulaciones (si no, el perfil queda con proyecto null)", async () => {
            const ahora = new Date("2026-11-02T12:00:00Z");

            await repository.buscarPerfilesConAlgunaRequerida(["h1"], {}, ahora);

            const proyecto = consulta.populate.mock.calls[0][0].find((p) => p.path === "proyecto");
            expect(proyecto.match).toEqual({
                estado: "Publicado",
                ...ACTIVO,
                busquedaAbierta: true,
                $or: [{ busquedaAbiertaHasta: null }, { busquedaAbiertaHasta: { $gte: ahora } }],
                fechaCierreProgramada: { $not: { $lte: ahora } },
            });
        });

        it("sin indicar la fecha, la búsqueda vencida se mide contra el momento de la consulta", async () => {
            const antes = Date.now();

            await repository.buscarPerfilesConAlgunaRequerida(["h1"]);

            const proyecto = consulta.populate.mock.calls[0][0].find((p) => p.path === "proyecto");
            const limite = proyecto.match.$or[1].busquedaAbiertaHasta.$gte;
            expect(limite).toBeInstanceOf(Date);
            expect(limite.getTime()).toBeGreaterThanOrEqual(antes);
            expect(limite.getTime()).toBeLessThanOrEqual(Date.now());
        });
    });

    describe("softDelete", () => {

        it("marca el perfil como eliminado solo si todavía no lo estaba", async () => {
            await repository.softDelete("f1");

            expect(Modelo.findOneAndUpdate).toHaveBeenCalledWith({ _id: "f1", ...ACTIVO }, { eliminado: true }, { new: true });
        });

        it("devuelve null si no existía o ya estaba eliminado", async () => {
            expect(await repository.softDelete("f1")).toBeNull();
        });
    });

    describe("softDeleteDeProyecto", () => {

        it("marca como eliminados todos los perfiles activos del proyecto, y solo esos", async () => {
            await repository.softDeleteDeProyecto("p1");

            expect(Modelo.updateMany).toHaveBeenCalledWith({ proyecto: "p1", ...ACTIVO }, { eliminado: true });
        });
    });

    it("nunca borra documentos", () => {
        expect(Modelo.deleteOne).toBeUndefined();
        expect(Modelo.deleteMany).toBeUndefined();
        expect(repository.eliminarPerfil).toBeUndefined();
        expect(repository.eliminarPerfilesDeProyecto).toBeUndefined();
    });

    it("guardarPerfil guarda y vuelve a poblar", async () => {
        const guardado = await repository.guardarPerfil({ nombre: "Frontend" });

        expect(guardado.guardado).toBe(true);
        expect(guardado.poblado).toBeDefined();
    });
});
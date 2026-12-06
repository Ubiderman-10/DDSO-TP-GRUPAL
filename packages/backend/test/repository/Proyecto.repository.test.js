import { jest } from "@jest/globals";
import { ProyectoRepository } from "../../repository/Proyecto.repository.js";

const ACTIVO = { eliminado: { $ne: true } };

describe("ProyectoRepository: baja lógica", () => {

    let Modelo;
    let consulta;
    let repository;

    beforeEach(() => {
        // El repositorio real usa MongoDB: acá se reemplaza el modelo por uno falso
        consulta = {
            resultado: null,
            items: [],
            populate: jest.fn(() => consulta),
            sort: jest.fn(() => consulta),
            skip: jest.fn(() => consulta),
            limit: jest.fn(async () => consulta.items),
            then(resolver) { return Promise.resolve(consulta.resultado).then(resolver); },
        };

        Modelo = class {
            constructor(datos) { Object.assign(this, datos); }
            async save() { this.guardado = true; return this; }
        };
        Modelo.findOne = jest.fn(() => consulta);
        Modelo.find = jest.fn(() => consulta);
        Modelo.countDocuments = jest.fn(async () => 25);
        Modelo.findOneAndUpdate = jest.fn(async () => null);

        repository = new ProyectoRepository(Modelo);
    });

    describe("buscarProyectoPorId", () => {

        it("solo busca entre los proyectos no eliminados", async () => {
            await repository.buscarProyectoPorId("665f1c2e8f1b2c0012345678");

            expect(Modelo.findOne).toHaveBeenCalledWith({ _id: "665f1c2e8f1b2c0012345678", ...ACTIVO });
        });

        it("los perfiles que se pueblan también son solo los no eliminados", async () => {
            await repository.buscarProyectoPorId("665f1c2e8f1b2c0012345678");

            const populates = consulta.populate.mock.calls[0][0];
            const perfiles = populates.find((p) => p.path === "perfiles");
            expect(perfiles.match).toEqual(ACTIVO);
        });
    });

    describe("buscarProyectosPaginado", () => {

        it("lista solo los no eliminados y cuenta solo los no eliminados (el total coincide con los items)", async () => {
            const resultado = await repository.buscarProyectosPaginado({ page: 2, pageSize: 10 });

            expect(Modelo.find).toHaveBeenCalledWith(ACTIVO);
            expect(Modelo.countDocuments).toHaveBeenCalledWith(ACTIVO);
            expect(consulta.skip).toHaveBeenCalledWith(10);
            expect(consulta.limit).toHaveBeenCalledWith(10);
            expect(resultado).toMatchObject({ total: 25, page: 2, pageSize: 10, totalPages: 3 });
        });

        it("ordena de los más recientes a los más antiguos", async () => {
            await repository.buscarProyectosPaginado();

            expect(consulta.sort).toHaveBeenCalledWith({ fechaAlta: -1 });
        });

        it("con texto, busca en el título o la descripción y cuenta con el mismo filtro", async () => {
            await repository.buscarProyectosPaginado({ texto: "huerta" });

            const [filtro] = Modelo.find.mock.calls[0];
            expect(filtro).toMatchObject(ACTIVO);
            expect(filtro.$or.map((condicion) => Object.keys(condicion)[0])).toEqual(["titulo", "descripcion"]);
            expect(Modelo.countDocuments).toHaveBeenCalledWith(filtro);
        });

        it("también puebla solo los perfiles no eliminados", async () => {
            await repository.buscarProyectosPaginado();

            const perfiles = consulta.populate.mock.calls[0][0].find((p) => p.path === "perfiles");
            expect(perfiles.match).toEqual(ACTIVO);
        });

        it("sin proyectos devuelve cero páginas", async () => {
            Modelo.countDocuments = jest.fn(async () => 0);

            expect((await repository.buscarProyectosPaginado()).totalPages).toBe(0);
        });
    });

    describe("softDelete", () => {

        it("marca el proyecto como eliminado solo si todavía no lo estaba", async () => {
            await repository.softDelete("p1");

            expect(Modelo.findOneAndUpdate).toHaveBeenCalledWith({ _id: "p1", ...ACTIVO }, { eliminado: true }, { new: true });
        });

        it("devuelve null si no existía o ya estaba eliminado", async () => {
            expect(await repository.softDelete("p1")).toBeNull();
        });

        it("devuelve el proyecto dado de baja", async () => {
            Modelo.findOneAndUpdate = jest.fn(async () => ({ id: "p1", eliminado: true }));

            expect(await repository.softDelete("p1")).toEqual({ id: "p1", eliminado: true });
        });

        it("nunca borra el documento", () => {
            expect(Modelo.deleteOne).toBeUndefined();
            expect(Modelo.findByIdAndDelete).toBeUndefined();
            expect(repository.eliminarProyecto).toBeUndefined();
        });
    });

    describe("buscarDeColectivo", () => {

        it("solo trae los proyectos no eliminados del colectivo, del más viejo al más nuevo", async () => {
            consulta.resultado = [{ id: "p1" }];

            const proyectos = await repository.buscarDeColectivo("665f1c2e8f1b2c0012345678");

            expect(Modelo.find).toHaveBeenCalledWith({ colectivo: "665f1c2e8f1b2c0012345678", ...ACTIVO });
            expect(consulta.sort).toHaveBeenCalledWith({ fechaAlta: 1 });
            expect(proyectos).toEqual([{ id: "p1" }]);
        });
    });

    describe("buscarVencidosParaCerrar", () => {

        it("busca los publicados, no eliminados, con la fecha de cierre programada ya cumplida", async () => {
            const ahora = new Date("2026-11-13T12:00:00Z");
            consulta.resultado = [{ id: "p1" }];

            const vencidos = await repository.buscarVencidosParaCerrar(ahora);

            expect(Modelo.find).toHaveBeenCalledWith({ estado: "Publicado", fechaCierreProgramada: { $lte: ahora }, ...ACTIVO });
            expect(vencidos).toEqual([{ id: "p1" }]);
        });

        it("sin indicar el momento usa el actual", async () => {
            await repository.buscarVencidosParaCerrar();

            expect(Modelo.find.mock.calls.at(-1)[0].fechaCierreProgramada.$lte).toBeInstanceOf(Date);
        });
    });

    describe("guardarProyecto", () => {

        it("guarda un objeto de dominio sin sus perfiles (se guardan aparte)", async () => {
            const guardado = await repository.guardarProyecto({ titulo: "Huertas", perfiles: [{ nombre: "x" }] });

            expect(guardado).toBeInstanceOf(Modelo);
            expect(guardado.titulo).toBe("Huertas");
            expect(guardado).not.toHaveProperty("perfiles");
            expect(guardado.guardado).toBe(true);
        });
    });
});
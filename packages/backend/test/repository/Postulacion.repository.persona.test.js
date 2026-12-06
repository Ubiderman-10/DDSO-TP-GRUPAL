import { jest } from "@jest/globals";
import mongoose from "mongoose";
import { PostulacionRepository } from "../../repository/Postulacion.repository.js";

describe("PostulacionRepository: postulaciones de una persona", () => {
    let Modelo;
    let consulta;
    let repository;

    beforeEach(() => {
        // El repositorio real usa MongoDB: acá se reemplaza el modelo por uno falso
        consulta = {
            resultado: [{ estado: "Pendiente" }],
            sort: jest.fn(() => consulta),
            populate: jest.fn(() => consulta),
            then: (resolver) => resolver(consulta.resultado),
        };
        Modelo = class {};
        Modelo.find = jest.fn(() => consulta);

        repository = new PostulacionRepository(Modelo);
    });

    it("busca por persona, de la más reciente a la más antigua, con perfil, proyecto y colectivo poblados", async () => {
        const personaId = new mongoose.Types.ObjectId().toString();

        const resultado = await repository.buscarDePersona(personaId);

        expect(Modelo.find).toHaveBeenCalledWith({ personaColaboradora: personaId });
        expect(consulta.sort).toHaveBeenCalledWith({ fechaPostulacion: -1 });
        expect(consulta.populate).toHaveBeenCalledWith({ path: "perfil", select: "nombre" });
        expect(consulta.populate).toHaveBeenCalledWith(
            expect.objectContaining({ path: "proyecto", populate: { path: "colectivo", select: "nombre" } }),
        );
        expect(resultado).toEqual([{ estado: "Pendiente" }]);
    });

    it("con un id de formato inválido no consulta la base", async () => {
        expect(await repository.buscarDePersona("no-es-un-id")).toEqual([]);
        expect(Modelo.find).not.toHaveBeenCalled();
    });
});

import { jest } from "@jest/globals";
import { PostulacionService } from "../../services/Postulacion.service.js";
import { Postulacion, EstadoPostulacion, OrigenBaja } from "../../domain/Postulacion.js";

describe("PostulacionService: mis postulaciones", () => {
    const colectivo = { id: "colectivo-1", nombre: "Colectivo Semillas" };
    const proyecto = { id: "proyecto-1", titulo: "Huertas Abiertas", colectivo };
    const perfil = { id: "perfil-1", nombre: "Frontend", proyecto };
    const persona = { id: "persona-1" };

    let postulacionRepository;
    let service;

    const postulacion = (id, prepararla = () => {}, { esAnonima = false } = {}) => {
        const nueva = new Postulacion({ perfil, personaColaboradora: persona, esAnonima });
        prepararla(nueva);
        nueva.id = id;
        return nueva;
    };

    beforeEach(() => {
        // El repositorio real usa MongoDB: en los tests de servicio se reemplaza por un mock
        postulacionRepository = { buscarDePersona: jest.fn(async () => []) };
        service = new PostulacionService(postulacionRepository, {}, {}, {});
    });

    it("devuelve cada postulación con su estado y los nombres de perfil, proyecto y colectivo", async () => {
        postulacionRepository.buscarDePersona.mockResolvedValue([
            postulacion("postulacion-2", (p) => p.aceptar()),
            postulacion("postulacion-1", () => {}, { esAnonima: true }),
        ]);

        const resultado = await service.listarPostulacionesDePersona("persona-1");

        expect(postulacionRepository.buscarDePersona).toHaveBeenCalledWith("persona-1");
        expect(resultado).toHaveLength(2);
        expect(resultado[0]).toMatchObject({
            id: "postulacion-2",
            estado: EstadoPostulacion.ACEPTADA,
            perfilId: "perfil-1",
            proyectoId: "proyecto-1",
            perfilNombre: "Frontend",
            proyectoTitulo: "Huertas Abiertas",
            colectivoNombre: "Colectivo Semillas",
        });
        expect(resultado[1]).toMatchObject({ estado: EstadoPostulacion.PENDIENTE, esAnonima: true });
    });

    it("incluye las bajas, con quién la dio y cuándo", async () => {
        postulacionRepository.buscarDePersona.mockResolvedValue([
            postulacion("postulacion-1", (p) => { p.aceptar(); p.darDeBaja(OrigenBaja.COLECTIVO); }),
        ]);

        const [baja] = await service.listarPostulacionesDePersona("persona-1");

        expect(baja.estado).toBe(EstadoPostulacion.BAJA);
        expect(baja.origenBaja).toBe(OrigenBaja.COLECTIVO);
        expect(baja.fechaBaja).toBeInstanceOf(Date);
    });

    it("si el perfil o el proyecto no vinieron poblados, deja los nombres en null en vez de fallar", async () => {
        const sinPoblar = postulacion("postulacion-1");
        sinPoblar.perfil = "perfil-1";
        sinPoblar.proyecto = "proyecto-1";
        postulacionRepository.buscarDePersona.mockResolvedValue([sinPoblar]);

        const [resultado] = await service.listarPostulacionesDePersona("persona-1");

        expect(resultado).toMatchObject({ perfilId: "perfil-1", perfilNombre: null, proyectoTitulo: null, colectivoNombre: null });
    });

    it("devuelve una lista vacía si la persona no se postuló a nada", async () => {
        expect(await service.listarPostulacionesDePersona("persona-1")).toEqual([]);
    });
});

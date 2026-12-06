import { jest } from "@jest/globals";
import { NotificacionRepository } from "../../repository/Notificacion.repository.js";

describe("NotificacionRepository", () => {
  const idValido = "665f1c2e8f1b2c0012345678";

  let Modelo;
  let consulta;
  let repository;

  beforeEach(() => {
    // El repositorio real usa MongoDB: acá se reemplaza el modelo por uno falso
    consulta = {
      resultado: [],
      sort: jest.fn(() => consulta),
      skip: jest.fn(() => consulta),
      limit: jest.fn(() => consulta),
      populate: jest.fn(async () => consulta.resultado),
    };

    Modelo = class {
      constructor(datos) {
        Object.assign(this, datos);
      }
      async save() {
        this.guardada = true;
        return this;
      }
      async populate(campo) {
        this.campoPoblado = campo;
        return this;
      }
    };
    Modelo.find = jest.fn(() => consulta);
    Modelo.findById = jest.fn(() => consulta);
    Modelo.countDocuments = jest.fn(async () => 1);

    repository = new NotificacionRepository(Modelo);
  });

  describe("guardarNotificacion", () => {
    it("inserta una entidad nueva como documento y la devuelve con el colectivo poblado", async () => {
      const entidad = { contenido: "Hola", perfil: { id: "perf-1" } };

      const guardada = await repository.guardarNotificacion(entidad);

      expect(guardada).toBeInstanceOf(Modelo);
      expect(guardada.contenido).toBe("Hola");
      expect(guardada.guardada).toBe(true);
      expect(guardada.campoPoblado).toBe("colectivo");
    });

    it("actualiza el mismo documento si la notificación ya venía de la base", async () => {
      const documento = new Modelo({ contenido: "Hola" });

      const guardada = await repository.guardarNotificacion(documento);

      expect(guardada).toBe(documento);
      expect(guardada.guardada).toBe(true);
    });
  });

  describe("búsquedas", () => {
    it("buscarNotificacionesPorColectivo filtra por colectivo, de la más nueva a la más vieja", async () => {
      consulta.resultado = [{ contenido: "Aviso" }];

      const resultado = await repository.buscarNotificacionesPorColectivo(idValido);

      expect(Modelo.find).toHaveBeenCalledWith({ colectivo: idValido });
      expect(consulta.sort).toHaveBeenCalledWith({ fecha: -1 });
      expect(resultado).toEqual([{ contenido: "Aviso" }]);
    });

    it("en los mensajes del colectivo puebla a la persona destinataria solo con su nombre", async () => {
      await repository.buscarNotificacionesPorColectivo(idValido);

      const [poblados] = consulta.populate.mock.calls[0];
      expect(poblados).toContainEqual({ path: "personaColaboradora", select: "nombreFantasia nombre apellido" });
    });

    it("buscarNotificacionesPorPersona filtra por persona colaboradora", async () => {
      consulta.resultado = [{ contenido: "Aviso" }];

      const resultado = await repository.buscarNotificacionesPorPersona(idValido);

      expect(Modelo.find).toHaveBeenCalledWith({ personaColaboradora: idValido });
      expect(resultado).toEqual([{ contenido: "Aviso" }]);
    });

    it("buscarNotificacionPorId devuelve la notificación encontrada", async () => {
      consulta.resultado = { contenido: "Aviso" };

      const resultado = await repository.buscarNotificacionPorId(idValido);

      expect(Modelo.findById).toHaveBeenCalledWith(idValido);
      expect(resultado).toEqual({ contenido: "Aviso" });
    });

    it("buscarNotificacionesPorColectivoPaginado pagina correctamente", async () => {
      consulta.resultado = [{ contenido: "Aviso" }];

      const resultado = await repository.buscarNotificacionesPorColectivoPaginado({
        colectivoId: idValido,
        page: 2,
        pageSize: 5,
      });

      expect(Modelo.find).toHaveBeenCalledWith({ colectivo: idValido });
      expect(consulta.sort).toHaveBeenCalledWith({ fecha: -1 });
      expect(consulta.skip).toHaveBeenCalledWith(5);
      expect(consulta.limit).toHaveBeenCalledWith(5);
      expect(resultado).toEqual({
        items: [{ contenido: "Aviso" }],
        total: 1,
        page: 2,
        pageSize: 5,
        totalPages: 1,
      });
    });

    it("buscarNotificacionesPorPersonaPaginado pagina correctamente", async () => {
      consulta.resultado = [{ contenido: "Aviso" }];

      const resultado = await repository.buscarNotificacionesPorPersonaPaginado({
        personaId: idValido,
        page: 1,
        pageSize: 10,
      });

      expect(Modelo.find).toHaveBeenCalledWith({ personaColaboradora: idValido });
      expect(consulta.sort).toHaveBeenCalledWith({ fecha: -1 });
      expect(consulta.skip).toHaveBeenCalledWith(0);
      expect(consulta.limit).toHaveBeenCalledWith(10);
      expect(resultado).toEqual({
        items: [{ contenido: "Aviso" }],
        total: 1,
        page: 1,
        pageSize: 10,
        totalPages: 1,
      });
    });

    it("con un id de formato inválido no consulta la base: no hay resultados", async () => {
      expect(await repository.buscarNotificacionPorId("no-es-un-id")).toBeNull();
      expect(await repository.buscarNotificacionesPorColectivo("no-es-un-id")).toEqual([]);
      expect(await repository.buscarNotificacionesPorPersona("no-es-un-id")).toEqual([]);
      expect(
        await repository.buscarNotificacionesPorColectivoPaginado({ colectivoId: "no-es-un-id" }),
      ).toEqual({ items: [], total: 0, page: 1, pageSize: 10, totalPages: 0 });
      expect(
        await repository.buscarNotificacionesPorPersonaPaginado({ personaId: "no-es-un-id" }),
      ).toEqual({ items: [], total: 0, page: 1, pageSize: 10, totalPages: 0 });

      expect(Modelo.find).not.toHaveBeenCalled();
      expect(Modelo.findById).not.toHaveBeenCalled();
    });
  });
});

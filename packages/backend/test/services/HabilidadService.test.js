import { jest } from "@jest/globals";
import { HabilidadService } from "../../services/Habilidad.service.js";
import { Habilidad } from "../../domain/Habilidad.js";
import { ConflictError } from "../../errors/ConflictError.js";
import { ValidationError } from "../../errors/ValidationError.js";

describe("HabilidadService", () => {
  let repository;
  let service;

  beforeEach(() => {
    repository = {
      guardarHabilidad: jest.fn(async (habilidad) => habilidad),
      buscarTodasLasHabilidades: jest.fn(),
      buscarHabilidadPorCodigo: jest.fn(),
    };
    service = new HabilidadService(repository);
  });

  it("crearHabilidad guarda una instancia de Habilidad en el repositorio y la retorna", async () => {
    const habilidad = await service.crearHabilidad({ titulo: "Node.js", descripcion: "Backend" });

    expect(repository.guardarHabilidad).toHaveBeenCalledTimes(1);
    expect(repository.guardarHabilidad.mock.calls[0][0]).toBeInstanceOf(Habilidad);
    expect(habilidad).toMatchObject({ titulo: "Node.js", descripcion: "Backend" });
  });

  it("crearHabilidad calcula el codigo como el titulo normalizado", async () => {
    const habilidad = await service.crearHabilidad({ titulo: "Desarrollo Web React" });

    expect(habilidad.codigo).toBe("desarrollo_web_react");
  });

  it("crearHabilidad ignora el codigo que mande el cliente", async () => {
    const habilidad = await service.crearHabilidad({ titulo: "Desarrollo Web React", codigo: "CODIGO_LIBRE" });

    expect(habilidad.codigo).toBe("desarrollo_web_react");
    expect(repository.buscarHabilidadPorCodigo).toHaveBeenCalledWith("desarrollo_web_react");
  });

  it("crearHabilidad lanza ValidationError y no guarda si falta el titulo", async () => {
    await expect(service.crearHabilidad({})).rejects.toThrow(ValidationError);
    expect(repository.guardarHabilidad).not.toHaveBeenCalled();
  });

  it("crearHabilidad lanza ValidationError y no guarda si el titulo no tiene letras ni numeros", async () => {
    await expect(service.crearHabilidad({ titulo: "!!! ---" })).rejects.toThrow(ValidationError);
    expect(repository.guardarHabilidad).not.toHaveBeenCalled();
  });

  it("crearHabilidad lanza ConflictError y no guarda si ya existe una habilidad con ese codigo", async () => {
    repository.buscarHabilidadPorCodigo.mockResolvedValue(
      new Habilidad({ titulo: "Node.js", codigo: "node_js" }),
    );

    await expect(service.crearHabilidad({ titulo: "node JS" })).rejects.toThrow(ConflictError);
    expect(repository.buscarHabilidadPorCodigo).toHaveBeenCalledWith("node_js");
    expect(repository.guardarHabilidad).not.toHaveBeenCalled();
  });

  it("listarHabilidades retorna lo que devuelve el repositorio", async () => {
    const habilidades = [
      new Habilidad({ titulo: "Node.js", codigo: "NODE" }),
      new Habilidad({ titulo: "React", codigo: "REACT" }),
    ];
    repository.buscarTodasLasHabilidades.mockResolvedValue(habilidades);

    await expect(service.listarHabilidades()).resolves.toHaveLength(2);
  });

  it("buscarHabilidadPorCodigo encuentra una habilidad existente", async () => {
    const habilidad = new Habilidad({ titulo: "Node.js", codigo: "NODE" });
    repository.buscarHabilidadPorCodigo.mockResolvedValue(habilidad);

    await expect(service.buscarHabilidadPorCodigo("NODE")).resolves.toBe(habilidad);
    expect(repository.buscarHabilidadPorCodigo).toHaveBeenCalledWith("NODE");
  });

  it("buscarHabilidadPorCodigo retorna null si no existe", async () => {
    repository.buscarHabilidadPorCodigo.mockResolvedValue(null);

    await expect(service.buscarHabilidadPorCodigo("INEXISTENTE")).resolves.toBeNull();
  });
});

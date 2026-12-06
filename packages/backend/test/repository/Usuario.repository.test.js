import { jest } from "@jest/globals";
import { UsuarioRepository } from "../../repository/Usuario.repository.js";

describe("UsuarioRepository", () => {
  let Modelo;
  let repository;

  beforeEach(() => {
    // El repositorio real usa MongoDB: acá se reemplaza el modelo por uno falso
    Modelo = class {
      constructor(datos) {
        Object.assign(this, datos);
      }
      async save() {
        this.guardado = true;
        return this;
      }
    };
    Modelo.findOne = jest.fn(async () => ({ email: "ana@mail.com" }));
    Modelo.findById = jest.fn(async () => ({ email: "ana@mail.com" }));

    repository = new UsuarioRepository(Modelo);
  });

  it("busca por email normalizado (sin espacios y en minúsculas)", async () => {
    await repository.buscarUsuarioPorEmail("  Ana@Mail.com ");
    expect(Modelo.findOne).toHaveBeenCalledWith({ email: "ana@mail.com" });
  });

  it("no consulta la base si el email no es un texto (evita la inyección NoSQL)", async () => {
    expect(await repository.buscarUsuarioPorEmail({ $ne: null })).toBeNull();
    expect(Modelo.findOne).not.toHaveBeenCalled();
  });

  it("con un id de formato inválido no consulta la base", async () => {
    expect(await repository.buscarUsuarioPorId("no-es-un-id")).toBeNull();
    expect(Modelo.findById).not.toHaveBeenCalled();
  });

  it("busca por id cuando el formato es válido", async () => {
    await repository.buscarUsuarioPorId("665f1c2e8f1b2c0012345678");
    expect(Modelo.findById).toHaveBeenCalledWith("665f1c2e8f1b2c0012345678");
  });

  it("inserta una entidad nueva como documento", async () => {
    const guardado = await repository.guardarUsuario({ email: "ana@mail.com" });
    expect(guardado).toBeInstanceOf(Modelo);
    expect(guardado.guardado).toBe(true);
  });

  it("actualiza el mismo documento si el usuario ya venía de la base", async () => {
    const documento = new Modelo({ email: "ana@mail.com" });
    expect(await repository.guardarUsuario(documento)).toBe(documento);
  });
});

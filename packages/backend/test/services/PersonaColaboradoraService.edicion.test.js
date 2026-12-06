import { jest } from "@jest/globals";
import { PersonaColaboradoraService } from "../../services/PersonaColaboradora.service.js";
import { PersonaColaboradora } from "../../domain/PersonaColaboradora.js";
import { Habilidad } from "../../domain/Habilidad.js";
import { Cuenta, TipoCuenta } from "../../domain/Cuenta.js";
import { MedioDeContacto, TipoMedioContacto } from "../../domain/MedioDeContacto.js";
import { NotFoundError } from "../../errors/NotFoundError.js";
import { ConflictError } from "../../errors/ConflictError.js";
import { ValidationError } from "../../errors/ValidationError.js";

describe("PersonaColaboradoraService: mi perfil", () => {
  const react = new Habilidad({ titulo: "React", codigo: "react" });

  let persona;
  let repository;
  let habilidadRepository;
  let service;

  beforeEach(() => {
    persona = new PersonaColaboradora({
      nombre: "Ana",
      apellido: "Gómez",
      cuentas: [new Cuenta({ nombreUsuario: "ana", tipo: TipoCuenta.GITHUB })],
      mediosDeContacto: [new MedioDeContacto({ tipo: TipoMedioContacto.EMAIL, valor: "ana@mail.com" })],
    });
    persona.id = "persona-1";

    // El repositorio real usa MongoDB: en los tests de servicio se reemplaza por un mock
    repository = {
      buscarPersonaPorId: jest.fn(async (id) => (id === "persona-1" ? persona : null)),
      guardarPersona: jest.fn(async (p) => p),
    };
    habilidadRepository = { buscarHabilidadPorCodigo: jest.fn(async (codigo) => (codigo === "react" ? react : null)) };
    service = new PersonaColaboradoraService(repository, habilidadRepository);
  });

  describe("obtenerMiPerfil", () => {
    it("incluye los medios de contacto: el perfil propio es el único lugar donde se ven", async () => {
      const perfil = await service.obtenerMiPerfil("persona-1");

      expect(perfil.id).toBe("persona-1");
      expect(perfil.mediosDeContacto).toEqual([{ tipo: "Email", valor: "ana@mail.com" }]);
    });

    it("el perfil público, en cambio, no los incluye", async () => {
      expect(await service.buscarPersonaColaboradoraPorId("persona-1")).not.toHaveProperty("mediosDeContacto");
    });

    it("lanza NotFoundError si la persona no existe", async () => {
      await expect(service.obtenerMiPerfil("persona-99")).rejects.toThrow(NotFoundError);
    });
  });

  describe("actualizarMiPerfil", () => {
    it("guarda los cambios y devuelve el perfil actualizado", async () => {
      const perfil = await service.actualizarMiPerfil("persona-1", { presentacion: "Backend", aceptaMensajeriaInterna: true });

      expect(perfil.presentacion).toBe("Backend");
      expect(perfil.aceptaMensajeriaInterna).toBe(true);
      expect(repository.guardarPersona).toHaveBeenCalledWith(persona);
    });

    it("no guarda nada si el cambio deja a la persona sin forma de identificarse", async () => {
      persona.cuentas = [];

      await expect(service.actualizarMiPerfil("persona-1", { nombre: "" })).rejects.toThrow(ValidationError);
      expect(repository.guardarPersona).not.toHaveBeenCalled();
    });
  });

  describe("reemplazarMisMediosDeContacto", () => {
    it("reemplaza la lista y valida cada medio según su tipo", async () => {
      const perfil = await service.reemplazarMisMediosDeContacto("persona-1", [
        { tipo: "WhatsApp", valor: "+5491155550101" },
        { tipo: "SMS", valor: "1155550202" },
      ]);

      expect(perfil.mediosDeContacto.map((m) => m.tipo)).toEqual(["WhatsApp", "SMS"]);
    });

    it("rechaza un medio inválido, uno repetido o algo que no es una lista, sin guardar", async () => {
      await expect(service.reemplazarMisMediosDeContacto("persona-1", [{ tipo: "Email", valor: "no-es-email" }])).rejects.toThrow(ValidationError);
      await expect(
        service.reemplazarMisMediosDeContacto("persona-1", [{ tipo: "SMS", valor: "1155550202" }, { tipo: "SMS", valor: "1155550202" }]),
      ).rejects.toThrow(ConflictError);
      await expect(service.reemplazarMisMediosDeContacto("persona-1", "email")).rejects.toThrow(ValidationError);

      expect(repository.guardarPersona).not.toHaveBeenCalled();
    });
  });

  describe("reemplazarMisCuentas", () => {
    it("reemplaza las cuentas", async () => {
      const perfil = await service.reemplazarMisCuentas("persona-1", [{ nombreUsuario: "ana-gomez", tipo: "GitLab" }]);

      expect(perfil.cuentas).toEqual([{ nombreUsuario: "ana-gomez", tipo: "GitLab" }]);
    });

    it("rechaza una cuenta con un tipo desconocido", async () => {
      await expect(service.reemplazarMisCuentas("persona-1", [{ nombreUsuario: "ana", tipo: "Bitbucket" }])).rejects.toThrow(ValidationError);
    });
  });

  describe("habilidades", () => {
    it("agregarMiHabilidad suma una habilidad del catálogo", async () => {
      const perfil = await service.agregarMiHabilidad("persona-1", "react");

      expect(perfil.habilidades.map((h) => h.codigo)).toEqual(["react"]);
    });

    it("agregarMiHabilidad lanza NotFoundError si la habilidad no existe", async () => {
      await expect(service.agregarMiHabilidad("persona-1", "cobol")).rejects.toThrow(NotFoundError);
    });

    it("quitarMiHabilidad saca la habilidad", async () => {
      await service.agregarMiHabilidad("persona-1", "react");

      const perfil = await service.quitarMiHabilidad("persona-1", "react");

      expect(perfil.habilidades).toEqual([]);
    });

    it("el código de la habilidad tiene que ser un texto: un objeto no llega a la base (inyección NoSQL)", async () => {
      await expect(service.agregarMiHabilidad("persona-1", { $regex: "^re" })).rejects.toThrow(ValidationError);
      await expect(service.agregarHabilidadAPersona({ personaId: "persona-1", habilidadCodigo: { $ne: null } })).rejects.toThrow(ValidationError);

      expect(habilidadRepository.buscarHabilidadPorCodigo).not.toHaveBeenCalled();
    });
  });
});

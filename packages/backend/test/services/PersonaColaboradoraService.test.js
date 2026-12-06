import { jest } from "@jest/globals";
import { PersonaColaboradoraService } from "../../services/PersonaColaboradora.service.js";
import { PersonaColaboradora } from "../../domain/PersonaColaboradora.js";
import { Habilidad } from "../../domain/Habilidad.js";
import { TipoCuenta } from "../../domain/Cuenta.js";
import { MedioDeContacto, TipoMedioContacto } from "../../domain/MedioDeContacto.js";
import { NotFoundError } from "../../errors/NotFoundError.js";
import { ConflictError } from "../../errors/ConflictError.js";
import { ValidationError } from "../../errors/ValidationError.js";

describe("PersonaColaboradoraService", () => {
  const datosBase = { nombre: "Kevin", apellido: "Samuel" };

  let repository;
  let habilidadRepository;
  let service;

  beforeEach(() => {
    // El repositorio real usa MongoDB: en los tests de servicio se reemplaza por un mock
    repository = {
      // simula que la base asigna el id al guardar
      guardarPersona: jest.fn(async (persona) => {
        persona.id ??= "665f1c2e8f1b2c0012345678";
        return persona;
      }),
      buscarPersonaPorId: jest.fn(),
      buscarTodasLasPersonas: jest.fn(),
    };
    habilidadRepository = { buscarHabilidadPorCodigo: jest.fn() };
    service = new PersonaColaboradoraService(repository, habilidadRepository);
  });

  describe("crearPersonaColaboradora", () => {
    it("guarda una instancia de PersonaColaboradora y devuelve su DTO con el id asignado", async () => {
      const dto = await service.crearPersonaColaboradora(datosBase);

      expect(repository.guardarPersona).toHaveBeenCalledTimes(1);
      expect(repository.guardarPersona.mock.calls[0][0]).toBeInstanceOf(PersonaColaboradora);
      expect(dto).toMatchObject({ id: "665f1c2e8f1b2c0012345678", nombre: "Kevin", apellido: "Samuel" });
    });

    it("permite crear una persona anónima con solo nombre de fantasía", async () => {
      const dto = await service.crearPersonaColaboradora({ nombreFantasia: "zorro_plateado" });

      expect(dto.nombreFantasia).toBe("zorro_plateado");
      expect(dto.nombre).toBeUndefined();
    });

    it("convierte las cuentas recibidas en el DTO", async () => {
      const dto = await service.crearPersonaColaboradora({
        cuentas: [{ nombreUsuario: "kevin-samuel", tipo: TipoCuenta.GITHUB }],
      });

      expect(dto.cuentas).toEqual([{ nombreUsuario: "kevin-samuel", tipo: TipoCuenta.GITHUB }]);
    });

    it("lanza error y no guarda si una cuenta es inválida", async () => {
      await expect(
        service.crearPersonaColaboradora({ ...datosBase, cuentas: [{ nombreUsuario: "kevin", tipo: "Bitbucket" }] }),
      ).rejects.toThrow("El tipo de cuenta debe ser alguno de los siguientes");
      expect(repository.guardarPersona).not.toHaveBeenCalled();
    });

    it("lanza ValidationError si las cuentas no son una lista", async () => {
      await expect(
        service.crearPersonaColaboradora({ ...datosBase, cuentas: "kevin" }),
      ).rejects.toThrow(ValidationError);
    });

    it("registra los medios de contacto recibidos como instancias de MedioDeContacto", async () => {
      await service.crearPersonaColaboradora({
        ...datosBase,
        mediosDeContacto: [
          { tipo: TipoMedioContacto.EMAIL, valor: "kevin@mail.com" },
          { tipo: TipoMedioContacto.WHATSAPP, valor: "+5491112345678" },
        ],
      });

      const guardada = repository.guardarPersona.mock.calls[0][0];
      expect(guardada.mediosDeContacto).toHaveLength(2);
      guardada.mediosDeContacto.forEach((m) => expect(m).toBeInstanceOf(MedioDeContacto));
    });

    it("no expone los medios de contacto en el DTO, pero sí si acepta mensajería interna", async () => {
      const dto = await service.crearPersonaColaboradora({
        ...datosBase,
        aceptaMensajeriaInterna: true,
        mediosDeContacto: [{ tipo: TipoMedioContacto.EMAIL, valor: "kevin@mail.com" }],
      });

      expect(dto).not.toHaveProperty("mediosDeContacto");
      expect(dto.aceptaMensajeriaInterna).toBe(true);
    });

    it("lanza ValidationError si los medios de contacto no son una lista", async () => {
      await expect(
        service.crearPersonaColaboradora({ ...datosBase, mediosDeContacto: "kevin@mail.com" }),
      ).rejects.toThrow(ValidationError);
      expect(repository.guardarPersona).not.toHaveBeenCalled();
    });

    it("lanza error y no guarda si un medio de contacto es inválido", async () => {
      await expect(
        service.crearPersonaColaboradora({
          ...datosBase,
          mediosDeContacto: [{ tipo: TipoMedioContacto.EMAIL, valor: "no-es-un-mail" }],
        }),
      ).rejects.toThrow(ValidationError);
      expect(repository.guardarPersona).not.toHaveBeenCalled();
    });

    it("lanza ConflictError y no guarda si repite un medio de contacto", async () => {
      await expect(
        service.crearPersonaColaboradora({
          ...datosBase,
          mediosDeContacto: [
            { tipo: TipoMedioContacto.EMAIL, valor: "kevin@mail.com" },
            { tipo: TipoMedioContacto.EMAIL, valor: "Kevin@mail.com" },
          ],
        }),
      ).rejects.toThrow(ConflictError);
      expect(repository.guardarPersona).not.toHaveBeenCalled();
    });

    it("lanza error y no guarda si la persona no tiene forma de identificarse", async () => {
      await expect(service.crearPersonaColaboradora({})).rejects.toThrow();
      expect(repository.guardarPersona).not.toHaveBeenCalled();
    });
  });

  describe("buscarPersonaColaboradoraPorId", () => {
    it("devuelve el DTO de una persona existente", async () => {
      const persona = new PersonaColaboradora(datosBase);
      persona.id = "abc";
      repository.buscarPersonaPorId.mockResolvedValue(persona);

      const dto = await service.buscarPersonaColaboradoraPorId("abc");

      expect(repository.buscarPersonaPorId).toHaveBeenCalledWith("abc");
      expect(dto.id).toBe("abc");
      expect(dto.nombre).toBe("Kevin");
    });

    it("lanza NotFoundError si no existe", async () => {
      repository.buscarPersonaPorId.mockResolvedValue(null);

      await expect(service.buscarPersonaColaboradoraPorId("999")).rejects.toThrow(NotFoundError);
      await expect(service.buscarPersonaColaboradoraPorId("999")).rejects.toThrow(
        "Persona colaboradora no encontrada",
      );
    });

    it("el DTO no expone campos internos ni las postulaciones", async () => {
      const persona = new PersonaColaboradora(datosBase);
      persona.id = "abc";
      persona.__v = 0;
      persona.createdAt = new Date();
      repository.buscarPersonaPorId.mockResolvedValue(persona);

      const dto = await service.buscarPersonaColaboradoraPorId("abc");

      expect(dto).not.toHaveProperty("__v");
      expect(dto).not.toHaveProperty("createdAt");
      expect(dto).not.toHaveProperty("postulaciones");
    });
  });

  it("listarPersonasColaboradoras devuelve los DTO de todas las personas", async () => {
    repository.buscarTodasLasPersonas.mockResolvedValue([
      new PersonaColaboradora(datosBase),
      new PersonaColaboradora({ nombre: "Lucas", apellido: "Perez" }),
    ]);

    const personas = await service.listarPersonasColaboradoras();

    expect(personas).toHaveLength(2);
    expect(personas.map((p) => p.nombre)).toEqual(["Kevin", "Lucas"]);
  });

  describe("agregarMedioDeContactoAPersona", () => {
    let persona;

    beforeEach(() => {
      persona = new PersonaColaboradora(datosBase);
      repository.buscarPersonaPorId.mockResolvedValue(persona);
    });

    it("agrega el medio de contacto a la persona y la guarda", async () => {
      const medio = await service.agregarMedioDeContactoAPersona({
        personaId: "abc",
        tipo: TipoMedioContacto.EMAIL,
        valor: "kevin@mail.com",
      });

      expect(medio).toEqual({ tipo: TipoMedioContacto.EMAIL, valor: "kevin@mail.com" });
      expect(persona.mediosDeContacto).toHaveLength(1);
      expect(repository.guardarPersona).toHaveBeenCalledWith(persona);
    });

    it("lanza NotFoundError si la persona no existe", async () => {
      repository.buscarPersonaPorId.mockResolvedValue(null);

      await expect(
        service.agregarMedioDeContactoAPersona({ personaId: "999", tipo: TipoMedioContacto.SMS, valor: "1144445555" }),
      ).rejects.toThrow(NotFoundError);
      expect(repository.guardarPersona).not.toHaveBeenCalled();
    });

    it("lanza ValidationError y no guarda si el medio es inválido", async () => {
      await expect(
        service.agregarMedioDeContactoAPersona({ personaId: "abc", tipo: TipoMedioContacto.SMS, valor: "hola" }),
      ).rejects.toThrow(ValidationError);
      expect(repository.guardarPersona).not.toHaveBeenCalled();
    });

    it("lanza ConflictError y no guarda si la persona ya tiene ese medio", async () => {
      persona.agregarMedioDeContacto(new MedioDeContacto({ tipo: TipoMedioContacto.EMAIL, valor: "kevin@mail.com" }));

      await expect(
        service.agregarMedioDeContactoAPersona({ personaId: "abc", tipo: TipoMedioContacto.EMAIL, valor: "kevin@mail.com" }),
      ).rejects.toThrow(ConflictError);
      expect(repository.guardarPersona).not.toHaveBeenCalled();
    });
  });

  describe("agregarHabilidadAPersona", () => {
    let persona;
    const node = new Habilidad({ titulo: "Node.js", codigo: "NODE", descripcion: "Backend" });

    beforeEach(() => {
      persona = new PersonaColaboradora(datosBase);
      persona.id = "abc";
      repository.buscarPersonaPorId.mockResolvedValue(persona);
    });

    it("agrega a la persona la habilidad que devuelve el repositorio y la guarda", async () => {
      habilidadRepository.buscarHabilidadPorCodigo.mockResolvedValue(node);

      const dto = await service.agregarHabilidadAPersona({ personaId: "abc", habilidadCodigo: "NODE" });

      expect(habilidadRepository.buscarHabilidadPorCodigo).toHaveBeenCalledWith("NODE");
      expect(repository.guardarPersona).toHaveBeenCalledWith(persona);
      expect(dto.habilidades).toEqual([{ codigo: "NODE", titulo: "Node.js", descripcion: "Backend" }]);
    });

    it("lanza NotFoundError si la habilidad no existe", async () => {
      habilidadRepository.buscarHabilidadPorCodigo.mockResolvedValue(null);

      await expect(
        service.agregarHabilidadAPersona({ personaId: "abc", habilidadCodigo: "INEXISTENTE" }),
      ).rejects.toThrow("Habilidad no encontrada");
      expect(repository.guardarPersona).not.toHaveBeenCalled();
    });

    it("lanza NotFoundError si la persona no existe", async () => {
      repository.buscarPersonaPorId.mockResolvedValue(null);

      await expect(
        service.agregarHabilidadAPersona({ personaId: "999", habilidadCodigo: "NODE" }),
      ).rejects.toThrow("Persona colaboradora no encontrada");
      expect(habilidadRepository.buscarHabilidadPorCodigo).not.toHaveBeenCalled();
    });

    it("lanza ConflictError y no guarda si la persona ya tiene la habilidad", async () => {
      habilidadRepository.buscarHabilidadPorCodigo.mockResolvedValue(node);
      persona.agregarHabilidad(node);

      await expect(
        service.agregarHabilidadAPersona({ personaId: "abc", habilidadCodigo: "NODE" }),
      ).rejects.toThrow(ConflictError);
      expect(repository.guardarPersona).not.toHaveBeenCalled();
    });
  });
});

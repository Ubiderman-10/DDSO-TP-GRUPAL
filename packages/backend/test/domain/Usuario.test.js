import { Usuario, RolUsuario } from "../../domain/Usuario.js";
import { ValidationError } from "../../errors/ValidationError.js";

describe("Usuario", () => {
  const datosPersona = {
    email: "ana@mail.com",
    passwordHash: "hash",
    rol: RolUsuario.PERSONA_COLABORADORA,
    personaColaboradora: { id: "persona-1" },
  };
  const datosColectivo = {
    email: "colectivo@mail.com",
    passwordHash: "hash",
    rol: RolUsuario.COLECTIVO,
    colectivo: { id: "colectivo-1" },
  };

  describe("constructor", () => {
    it("crea un usuario de persona colaboradora", () => {
      const usuario = new Usuario(datosPersona);
      expect(usuario.esPersonaColaboradora()).toBe(true);
      expect(usuario.esColectivo()).toBe(false);
    });

    it("crea un usuario de colectivo", () => {
      const usuario = new Usuario(datosColectivo);
      expect(usuario.esColectivo()).toBe(true);
    });

    it("normaliza el email: sin espacios y en minúsculas", () => {
      const usuario = new Usuario({ ...datosPersona, email: "  Ana@Mail.COM " });
      expect(usuario.email).toBe("ana@mail.com");
    });

    it("rechaza un email con formato inválido", () => {
      expect(() => new Usuario({ ...datosPersona, email: "no-es-un-email" })).toThrow(ValidationError);
      expect(() => new Usuario({ ...datosPersona, email: { $ne: null } })).toThrow(ValidationError);
    });

    it("exige el hash de la contraseña", () => {
      expect(() => new Usuario({ ...datosPersona, passwordHash: undefined })).toThrow(ValidationError);
    });

    it("rechaza un rol desconocido", () => {
      expect(() => new Usuario({ ...datosPersona, rol: "Administrador" })).toThrow(ValidationError);
    });

    it("un usuario de colectivo tiene que estar asociado a un colectivo y a nada más", () => {
      expect(() => new Usuario({ ...datosColectivo, colectivo: null })).toThrow(ValidationError);
      expect(() => new Usuario({ ...datosColectivo, personaColaboradora: { id: "p" } })).toThrow(ValidationError);
    });

    it("un usuario de persona tiene que estar asociado a una persona y a nada más", () => {
      expect(() => new Usuario({ ...datosPersona, personaColaboradora: null })).toThrow(ValidationError);
      expect(() => new Usuario({ ...datosPersona, colectivo: { id: "c" } })).toThrow(ValidationError);
    });
  });

  describe("validarPassword", () => {
    it("acepta una contraseña de 8 caracteres o más", () => {
      expect(() => Usuario.validarPassword("12345678")).not.toThrow();
    });

    it("rechaza una contraseña corta o que no es un texto", () => {
      expect(() => Usuario.validarPassword("1234567")).toThrow(ValidationError);
      expect(() => Usuario.validarPassword(undefined)).toThrow(ValidationError);
      expect(() => Usuario.validarPassword(12345678)).toThrow(ValidationError);
    });
  });

  describe("datosDeSesion", () => {
    it("devuelve el id, el rol y el id de la entidad que representa", () => {
      const usuario = new Usuario(datosColectivo);
      usuario.id = "usuario-1";

      expect(usuario.datosDeSesion()).toEqual({
        id: "usuario-1",
        rol: RolUsuario.COLECTIVO,
        colectivoId: "colectivo-1",
        personaColaboradoraId: null,
      });
    });

    it("acepta referencias como id suelto o como documento con _id", () => {
      const usuario = new Usuario({ ...datosPersona, personaColaboradora: "persona-9" });
      usuario._id = "usuario-9";

      expect(usuario.datosDeSesion()).toMatchObject({ id: "usuario-9", personaColaboradoraId: "persona-9" });
    });

    it("no inventa un id si el usuario todavía no se guardó", () => {
      expect(new Usuario(datosPersona).datosDeSesion().id).toBeNull();
    });
  });
});

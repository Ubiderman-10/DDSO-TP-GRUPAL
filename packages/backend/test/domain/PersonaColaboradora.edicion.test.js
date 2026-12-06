import { PersonaColaboradora } from "../../domain/PersonaColaboradora.js";
import { Habilidad } from "../../domain/Habilidad.js";
import { Cuenta, TipoCuenta } from "../../domain/Cuenta.js";
import { MedioDeContacto, TipoMedioContacto } from "../../domain/MedioDeContacto.js";
import { ConflictError } from "../../errors/ConflictError.js";
import { NotFoundError } from "../../errors/NotFoundError.js";
import { ValidationError } from "../../errors/ValidationError.js";

describe("PersonaColaboradora: edición del perfil", () => {
  const github = (usuario) => new Cuenta({ nombreUsuario: usuario, tipo: TipoCuenta.GITHUB });
  const email = (valor) => new MedioDeContacto({ tipo: TipoMedioContacto.EMAIL, valor });

  describe("actualizarDatos", () => {
    it("cambia solo los campos que vienen y conserva el resto", () => {
      const persona = new PersonaColaboradora({ nombre: "Ana", apellido: "Gómez", presentacion: "Hola" });

      persona.actualizarDatos({ presentacion: "Desarrolladora web", aceptaMensajeriaInterna: true });

      expect(persona.presentacion).toBe("Desarrolladora web");
      expect(persona.aceptaMensajeriaInterna).toBe(true);
      expect(persona.nombre).toBe("Ana");
      expect(persona.apellido).toBe("Gómez");
    });

    it("permite pasar a ser anónima con un nombre de fantasía", () => {
      const persona = new PersonaColaboradora({ nombre: "Ana", apellido: "Gómez" });

      persona.actualizarDatos({ nombreFantasia: "zorro_plateado" });

      expect(persona.nombreFantasia).toBe("zorro_plateado");
    });

    it("no deja a la persona sin ninguna forma de identificarse", () => {
      const persona = new PersonaColaboradora({ nombreFantasia: "zorro_plateado" });

      expect(() => persona.actualizarDatos({ nombreFantasia: "  " })).toThrow(ValidationError);
      expect(persona.nombreFantasia).toBe("zorro_plateado");
    });

    it("rechaza pronombres que no son una lista de textos", () => {
      const persona = new PersonaColaboradora({ nombreFantasia: "zorro" });

      expect(() => persona.actualizarDatos({ pronombres: "ella" })).toThrow(ValidationError);
      expect(() => persona.actualizarDatos({ pronombres: [1] })).toThrow(ValidationError);
    });

    it("rechaza un aceptaMensajeriaInterna que no es booleano", () => {
      const persona = new PersonaColaboradora({ nombreFantasia: "zorro" });

      expect(() => persona.actualizarDatos({ aceptaMensajeriaInterna: "si" })).toThrow(ValidationError);
    });
  });

  describe("reemplazarMediosDeContacto", () => {
    it("reemplaza la lista completa (permite dejarla vacía)", () => {
      const persona = new PersonaColaboradora({ nombreFantasia: "zorro", mediosDeContacto: [email("a@mail.com")] });

      persona.reemplazarMediosDeContacto([email("b@mail.com")]);
      expect(persona.mediosDeContacto.map((m) => m.valor)).toEqual(["b@mail.com"]);

      persona.reemplazarMediosDeContacto([]);
      expect(persona.mediosDeContacto).toEqual([]);
    });

    it("rechaza medios repetidos sin distinguir mayúsculas y no cambia nada", () => {
      const persona = new PersonaColaboradora({ nombreFantasia: "zorro", mediosDeContacto: [email("a@mail.com")] });

      expect(() => persona.reemplazarMediosDeContacto([email("b@mail.com"), email("B@mail.com")])).toThrow(ConflictError);
      expect(persona.mediosDeContacto.map((m) => m.valor)).toEqual(["a@mail.com"]);
    });
  });

  describe("reemplazarCuentas", () => {
    it("reemplaza la lista completa", () => {
      const persona = new PersonaColaboradora({ nombre: "Ana", apellido: "Gómez", cuentas: [github("ana")] });

      persona.reemplazarCuentas([github("ana-gomez")]);

      expect(persona.cuentas.map((c) => c.nombreUsuario)).toEqual(["ana-gomez"]);
    });

    it("rechaza cuentas repetidas (mismo tipo y usuario, sin distinguir mayúsculas)", () => {
      const persona = new PersonaColaboradora({ nombre: "Ana", apellido: "Gómez" });

      expect(() => persona.reemplazarCuentas([github("ana"), github("ANA")])).toThrow(ConflictError);
    });

    it("no permite quedarse sin cuentas si la cuenta era la única forma de identificarse", () => {
      const persona = new PersonaColaboradora({ cuentas: [github("ana")] });

      expect(() => persona.reemplazarCuentas([])).toThrow(ValidationError);
      expect(persona.cuentas).toHaveLength(1);
    });

    it("sí permite quedarse sin cuentas si tiene nombre y apellido", () => {
      const persona = new PersonaColaboradora({ nombre: "Ana", apellido: "Gómez", cuentas: [github("ana")] });

      persona.reemplazarCuentas([]);

      expect(persona.cuentas).toEqual([]);
    });
  });

  describe("quitarHabilidad", () => {
    const react = new Habilidad({ titulo: "React", codigo: "react" });
    const node = new Habilidad({ titulo: "Node", codigo: "node" });

    it("saca la habilidad por su código", () => {
      const persona = new PersonaColaboradora({ nombreFantasia: "zorro", habilidades: [react, node] });

      persona.quitarHabilidad("react");

      expect(persona.habilidades).toEqual([node]);
    });

    it("lanza NotFoundError si la persona no tiene esa habilidad", () => {
      const persona = new PersonaColaboradora({ nombreFantasia: "zorro", habilidades: [node] });

      expect(() => persona.quitarHabilidad("react")).toThrow(NotFoundError);
    });
  });
});

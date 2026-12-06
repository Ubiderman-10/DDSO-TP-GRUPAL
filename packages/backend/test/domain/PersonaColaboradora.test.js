
import { PersonaColaboradora } from "../../domain/PersonaColaboradora.js";
import { Habilidad } from "../../domain/Habilidad.js";
import { Cuenta, TipoCuenta } from "../../domain/Cuenta.js";
import { MedioDeContacto, TipoMedioContacto } from "../../domain/MedioDeContacto.js";
import { Postulacion, OrigenBaja } from "../../domain/Postulacion.js";
import { ConflictError } from "../../errors/ConflictError.js";
import { ValidationError } from "../../errors/ValidationError.js";

describe("PersonaColaboradora", () => {
  const datosBase = { nombre: "Kevin", apellido: "Samuel" };

  // Perfil mínimo para armar postulaciones: alcanza con que conozca su proyecto y el colectivo dueño
  const perfilDe = (colectivoId) => ({ id: "perfil-1", proyecto: { id: "proyecto-1", colectivo: { id: colectivoId } } });

  it("lanza un error si falta el nombre o el apellido y no hay nombre de fantasía ni cuentas", () => {
    expect(() => new PersonaColaboradora({ apellido: "Samuel" })).toThrow();
    expect(() => new PersonaColaboradora({ nombre: "Kevin" })).toThrow();
    expect(() => new PersonaColaboradora({})).toThrow();
  });

  it("permite una persona anónima que solo indica un nombre de fantasía", () => {
    const persona = new PersonaColaboradora({ nombreFantasia: "zorro_plateado" });
    expect(persona.nombreFantasia).toBe("zorro_plateado");
  });

  it("permite una persona que solo indica su cuenta de GitHub o GitLab", () => {
    const cuenta = new Cuenta({ nombreUsuario: "kevin-samuel", tipo: TipoCuenta.GITHUB });
    const persona = new PersonaColaboradora({ cuentas: [cuenta] });
    expect(persona.cuentas).toContain(cuenta);
  });

  it("rechaza un nombre de fantasía vacío si no hay otra forma de identificarse", () => {
    expect(() => new PersonaColaboradora({ nombreFantasia: "   " })).toThrow();
  });

  it("tieneHabilidad retorna true si la habilidad ya fue agregada", () => {
    const persona = new PersonaColaboradora(datosBase);
    const habilidad = new Habilidad({ titulo: "Node.js", codigo: "NODE" });
    persona.agregarHabilidad(habilidad);
    expect(persona.tieneHabilidad(habilidad)).toBe(true);
  });

  it("agregarHabilidad lanza ConflictError si la persona ya tiene esa habilidad", () => {
    const persona = new PersonaColaboradora(datosBase);
    persona.agregarHabilidad(new Habilidad({ titulo: "Node.js", codigo: "NODE" }));

    expect(() =>
      persona.agregarHabilidad(new Habilidad({ titulo: "Node.js", codigo: "NODE" })),
    ).toThrow(ConflictError);
    expect(persona.habilidades).toHaveLength(1);
  });

  it("tieneHabilidad retorna false si la habilidad no fue agregada", () => {
    const persona = new PersonaColaboradora(datosBase);
    const habilidad = new Habilidad({ titulo: "Node.js", codigo: "NODE" });
    expect(persona.tieneHabilidad(habilidad)).toBe(false);
  });

  it("arranca sin postulaciones", () => {
    const persona = new PersonaColaboradora(datosBase);
    expect(persona.postulaciones).toEqual([]);
  });

  it("agregarPostulacion suma la postulación a la lista", () => {
    const persona = new PersonaColaboradora(datosBase);
    const postulacion = new Postulacion({ perfil: perfilDe("colectivo-1"), personaColaboradora: persona });
    persona.agregarPostulacion(postulacion);
    expect(persona.postulaciones).toEqual([postulacion]);
  });

  it("agregarPostulacion rechaza una postulación nula", () => {
    const persona = new PersonaColaboradora(datosBase);
    expect(() => persona.agregarPostulacion(null)).toThrow(ValidationError);
  });

  it("agregarCuenta añade la cuenta al array de cuentas", () => {
    const persona = new PersonaColaboradora(datosBase);
    const cuenta = new Cuenta({ nombreUsuario: "kevin-samuel", tipo: TipoCuenta.GITHUB });
    persona.agregarCuenta(cuenta);
    expect(persona.cuentas).toContain(cuenta);
  });

  it("arranca sin medios de contacto y sin aceptar mensajería interna", () => {
    const persona = new PersonaColaboradora(datosBase);
    expect(persona.mediosDeContacto).toEqual([]);
    expect(persona.aceptaMensajeriaInterna).toBe(false);
  });

  it("permite registrar cero o más medios de contacto al crearla", () => {
    const email = new MedioDeContacto({ tipo: TipoMedioContacto.EMAIL, valor: "kevin@mail.com" });
    const sms = new MedioDeContacto({ tipo: TipoMedioContacto.SMS, valor: "1144445555" });
    const persona = new PersonaColaboradora({ ...datosBase, mediosDeContacto: [email, sms] });
    expect(persona.mediosDeContacto).toEqual([email, sms]);
  });

  it("agregarMedioDeContacto añade el medio a la lista", () => {
    const persona = new PersonaColaboradora(datosBase);
    const email = new MedioDeContacto({ tipo: TipoMedioContacto.EMAIL, valor: "kevin@mail.com" });
    persona.agregarMedioDeContacto(email);
    expect(persona.mediosDeContacto).toContain(email);
    expect(persona.tieneMedioDeContacto(email)).toBe(true);
  });

  it("agregarMedioDeContacto lanza ConflictError si ya tiene ese mismo medio", () => {
    const persona = new PersonaColaboradora(datosBase);
    persona.agregarMedioDeContacto(new MedioDeContacto({ tipo: TipoMedioContacto.EMAIL, valor: "kevin@mail.com" }));
    const repetido = new MedioDeContacto({ tipo: TipoMedioContacto.EMAIL, valor: "KEVIN@mail.com" });
    expect(() => persona.agregarMedioDeContacto(repetido)).toThrow(ConflictError);
    expect(persona.mediosDeContacto).toHaveLength(1);
  });

  it("acepta el mismo valor en tipos distintos (WhatsApp y SMS del mismo número)", () => {
    const persona = new PersonaColaboradora(datosBase);
    persona.agregarMedioDeContacto(new MedioDeContacto({ tipo: TipoMedioContacto.WHATSAPP, valor: "1144445555" }));
    persona.agregarMedioDeContacto(new MedioDeContacto({ tipo: TipoMedioContacto.SMS, valor: "1144445555" }));
    expect(persona.mediosDeContacto).toHaveLength(2);
  });

  it("puede indicar que acepta mensajería interna", () => {
    const persona = new PersonaColaboradora({ ...datosBase, aceptaMensajeriaInterna: true });
    expect(persona.aceptaMensajeriaInterna).toBe(true);
  });

  describe("puedeVerDatosPersonales", () => {
    const colectivo = { id: "colectivo-1" };

    const personaConPostulacion = (prepararPostulacion) => {
      const persona = new PersonaColaboradora(datosBase);
      const postulacion = new Postulacion({ perfil: perfilDe("colectivo-1"), personaColaboradora: persona });
      prepararPostulacion(postulacion);
      persona.agregarPostulacion(postulacion);
      return persona;
    };

    it("es true para el colectivo que aceptó una postulación de la persona", () => {
      const persona = personaConPostulacion((p) => p.aceptar());
      expect(persona.puedeVerDatosPersonales(colectivo)).toBe(true);
    });

    it("es false si la persona no tiene postulaciones", () => {
      const persona = new PersonaColaboradora(datosBase);
      expect(persona.puedeVerDatosPersonales(colectivo)).toBe(false);
    });

    it("es false mientras la postulación está pendiente", () => {
      const persona = personaConPostulacion(() => {});
      expect(persona.puedeVerDatosPersonales(colectivo)).toBe(false);
    });

    it("es false si la postulación fue rechazada", () => {
      const persona = personaConPostulacion((p) => p.rechazar());
      expect(persona.puedeVerDatosPersonales(colectivo)).toBe(false);
    });

    it("es false si la postulación aceptada después se dio de baja", () => {
      const persona = personaConPostulacion((p) => {
        p.aceptar();
        p.darDeBaja(OrigenBaja.PERSONA_COLABORADORA);
      });
      expect(persona.puedeVerDatosPersonales(colectivo)).toBe(false);
    });

    it("es false para otro colectivo aunque la postulación esté aceptada", () => {
      const persona = personaConPostulacion((p) => p.aceptar());
      expect(persona.puedeVerDatosPersonales({ id: "otro-colectivo" })).toBe(false);
    });

    it("compara por id, aunque el colectivo llegue como documento o como id suelto", () => {
      const persona = personaConPostulacion((p) => p.aceptar());
      expect(persona.puedeVerDatosPersonales({ _id: "colectivo-1" })).toBe(true);
      expect(persona.puedeVerDatosPersonales("colectivo-1")).toBe(true);
    });

    it("es false si no se indica colectivo", () => {
      const persona = personaConPostulacion((p) => p.aceptar());
      expect(persona.puedeVerDatosPersonales(null)).toBe(false);
    });
  });
});

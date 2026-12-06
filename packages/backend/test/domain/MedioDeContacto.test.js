import { MedioDeContacto, TipoMedioContacto } from "../../domain/MedioDeContacto.js";
import { ValidationError } from "../../errors/ValidationError.js";

describe("TipoMedioContacto", () => {
  it("es un enum congelado", () => {
    expect(Object.isFrozen(TipoMedioContacto)).toBe(true);
  });

  it("tiene los tipos email, whatsapp y sms", () => {
    expect(Object.keys(TipoMedioContacto)).toEqual(["EMAIL", "WHATSAPP", "SMS"]);
  });
});

describe("MedioDeContacto", () => {
  it("se crea correctamente con un email válido", () => {
    const medio = new MedioDeContacto({ tipo: TipoMedioContacto.EMAIL, valor: "kevin@mail.com" });
    expect(medio.tipo).toBe(TipoMedioContacto.EMAIL);
    expect(medio.valor).toBe("kevin@mail.com");
  });

  it("se crea correctamente con un número de WhatsApp o SMS", () => {
    const whatsapp = new MedioDeContacto({ tipo: TipoMedioContacto.WHATSAPP, valor: "+54 9 11 1234-5678" });
    const sms = new MedioDeContacto({ tipo: TipoMedioContacto.SMS, valor: "1144445555" });
    expect(whatsapp.valor).toBe("+54 9 11 1234-5678");
    expect(sms.valor).toBe("1144445555");
  });

  it("le saca los espacios sobrantes al valor", () => {
    const medio = new MedioDeContacto({ tipo: TipoMedioContacto.EMAIL, valor: "  kevin@mail.com  " });
    expect(medio.valor).toBe("kevin@mail.com");
  });

  it("lanza ValidationError si el tipo no es válido o falta", () => {
    expect(() => new MedioDeContacto({ tipo: "Telegram", valor: "kevin" })).toThrow(ValidationError);
    expect(() => new MedioDeContacto({ valor: "kevin@mail.com" })).toThrow(ValidationError);
  });

  it("lanza ValidationError si falta el valor o está vacío", () => {
    expect(() => new MedioDeContacto({ tipo: TipoMedioContacto.EMAIL })).toThrow(ValidationError);
    expect(() => new MedioDeContacto({ tipo: TipoMedioContacto.EMAIL, valor: "   " })).toThrow(ValidationError);
  });

  it("lanza ValidationError si el email no tiene formato de email", () => {
    expect(() => new MedioDeContacto({ tipo: TipoMedioContacto.EMAIL, valor: "kevin" })).toThrow(ValidationError);
    expect(() => new MedioDeContacto({ tipo: TipoMedioContacto.EMAIL, valor: "kevin@mail" })).toThrow(ValidationError);
  });

  it("lanza ValidationError si el teléfono no tiene formato de número", () => {
    expect(() => new MedioDeContacto({ tipo: TipoMedioContacto.WHATSAPP, valor: "hola" })).toThrow(ValidationError);
    expect(() => new MedioDeContacto({ tipo: TipoMedioContacto.SMS, valor: "123" })).toThrow(ValidationError);
  });

  it("esIgualA compara tipo y valor sin distinguir mayúsculas", () => {
    const medio = new MedioDeContacto({ tipo: TipoMedioContacto.EMAIL, valor: "Kevin@mail.com" });
    const igual = new MedioDeContacto({ tipo: TipoMedioContacto.EMAIL, valor: "kevin@mail.com" });
    const otroTipo = new MedioDeContacto({ tipo: TipoMedioContacto.SMS, valor: "1144445555" });
    expect(medio.esIgualA(igual)).toBe(true);
    expect(medio.esIgualA(otroTipo)).toBe(false);
  });
});

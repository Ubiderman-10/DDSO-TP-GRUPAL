
import { Cuenta, TipoCuenta } from "../../domain/Cuenta.js";

describe("TipoCuenta", () => {
  it("es un enum congelado", () => {
    expect(Object.isFrozen(TipoCuenta)).toBe(true);
  });
});

describe("Cuenta", () => {
  it("se crea correctamente con nombreUsuario y tipo válidos", () => {
    const cuenta = new Cuenta({ nombreUsuario: "kevin-samuel", tipo: TipoCuenta.GITHUB });
    expect(cuenta.nombreUsuario).toBe("kevin-samuel");
    expect(cuenta.tipo).toBe(TipoCuenta.GITHUB);
  });

  it("lanza un error si falta el nombreUsuario", () => {
    expect(() => new Cuenta({ tipo: TipoCuenta.GITHUB })).toThrow();
  });

  it("lanza un error si el tipo no es válido", () => {
    expect(() => new Cuenta({ nombreUsuario: "kevin-samuel", tipo: "BITBUCKET" })).toThrow();
  });
});

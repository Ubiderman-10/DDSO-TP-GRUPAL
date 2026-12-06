import { HasheadorDePasswords } from "../../services/autenticacion/HasheadorDePasswords.js";
import { EmisorDeTokens } from "../../services/autenticacion/EmisorDeTokens.js";
import { UnauthorizedError } from "../../errors/UnauthorizedError.js";

describe("Adaptadores de autenticación", () => {
  describe("HasheadorDePasswords (bcrypt)", () => {
    // Pocas rondas para que el test sea rápido; en la aplicación se usan 10
    const hasheador = new HasheadorDePasswords({ rondas: 4 });

    it("el hash no es la contraseña y solo coincide con la contraseña original", async () => {
      const hash = await hasheador.hashear("secreto123");

      expect(hash).not.toBe("secreto123");
      expect(await hasheador.coincide("secreto123", hash)).toBe(true);
      expect(await hasheador.coincide("otra-clave", hash)).toBe(false);
    });
  });

  describe("EmisorDeTokens (JWT)", () => {
    const emisor = new EmisorDeTokens({ secreto: "secreto-de-prueba", expiraEn: "1h" });

    it("un token emitido se verifica y conserva sus datos", () => {
      const token = emisor.emitir({ sub: "usuario-1", rol: "Colectivo" });

      expect(emisor.verificar(token)).toMatchObject({ sub: "usuario-1", rol: "Colectivo" });
    });

    it("rechaza un token firmado con otro secreto", () => {
      const ajeno = new EmisorDeTokens({ secreto: "otro-secreto" }).emitir({ sub: "usuario-1" });

      expect(() => emisor.verificar(ajeno)).toThrow(UnauthorizedError);
    });

    it("rechaza un token vencido avisando que la sesión expiró", () => {
      const vencido = new EmisorDeTokens({ secreto: "secreto-de-prueba", expiraEn: "-1s" }).emitir({ sub: "usuario-1" });

      expect(() => emisor.verificar(vencido)).toThrow("La sesión expiró: volvé a iniciar sesión");
    });

    it("rechaza un texto que no es un token", () => {
      expect(() => emisor.verificar("cualquier-cosa")).toThrow("El token de sesión no es válido");
    });

    it("no se puede crear sin un secreto", () => {
      expect(() => new EmisorDeTokens({})).toThrow("JWT_SECRET");
    });
  });
});

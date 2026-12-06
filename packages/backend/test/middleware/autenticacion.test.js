import { jest } from "@jest/globals";
import { cargarUsuario, requerirSesion, requerirRol } from "../../middleware/autenticacion.js";
import { UnauthorizedError } from "../../errors/UnauthorizedError.js";
import { ForbiddenError } from "../../errors/ForbiddenError.js";

describe("Middleware de autenticación", () => {
  const sesion = { id: "usuario-1", rol: "Colectivo", colectivoId: "colectivo-1", personaColaboradoraId: null };
  const autenticacionService = {
    verificarToken: jest.fn((token) => {
      if (token !== "token-valido") throw new UnauthorizedError("El token de sesión no es válido");
      return sesion;
    }),
  };

  const ejecutar = (middleware, req) => {
    const next = jest.fn();
    middleware(req, {}, next);
    return next;
  };

  describe("cargarUsuario", () => {
    const middleware = cargarUsuario(autenticacionService);

    it("sin encabezado Authorization deja seguir el pedido como anónimo", () => {
      const req = { headers: {} };
      const next = ejecutar(middleware, req);

      expect(next).toHaveBeenCalledWith();
      expect(req.usuario).toBeUndefined();
    });

    it("con un token válido deja en req.usuario quién opera", () => {
      const req = { headers: { authorization: "Bearer token-valido" } };
      const next = ejecutar(middleware, req);

      expect(next).toHaveBeenCalledWith();
      expect(req.usuario).toEqual(sesion);
    });

    it("con un token inválido corta con 401", () => {
      const next = ejecutar(middleware, { headers: { authorization: "Bearer otro" } });
      expect(next.mock.calls[0][0]).toBeInstanceOf(UnauthorizedError);
    });

    it("con un encabezado mal formado corta con 401", () => {
      const next = ejecutar(middleware, { headers: { authorization: "token-valido" } });
      expect(next.mock.calls[0][0]).toBeInstanceOf(UnauthorizedError);
    });
  });

  describe("requerirSesion", () => {
    it("deja pasar si hay sesión", () => {
      expect(ejecutar(requerirSesion, { usuario: sesion })).toHaveBeenCalledWith();
    });

    it("corta con 401 si no hay sesión", () => {
      const next = ejecutar(requerirSesion, {});
      expect(next.mock.calls[0][0]).toBeInstanceOf(UnauthorizedError);
    });
  });

  describe("requerirRol", () => {
    it("deja pasar si el usuario tiene el rol pedido", () => {
      expect(ejecutar(requerirRol("Colectivo"), { usuario: sesion })).toHaveBeenCalledWith();
    });

    it("corta con 403 si el usuario tiene otro rol", () => {
      const next = ejecutar(requerirRol("Persona colaboradora"), { usuario: sesion });
      expect(next.mock.calls[0][0]).toBeInstanceOf(ForbiddenError);
    });

    it("corta con 401 si no hay sesión", () => {
      const next = ejecutar(requerirRol("Colectivo"), {});
      expect(next.mock.calls[0][0]).toBeInstanceOf(UnauthorizedError);
    });
  });
});

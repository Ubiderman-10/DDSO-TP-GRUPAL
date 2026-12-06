import { jest } from "@jest/globals";
import { AutenticacionService } from "../../services/Autenticacion.service.js";
import { RolUsuario } from "../../domain/Usuario.js";
import { ConflictError } from "../../errors/ConflictError.js";
import { UnauthorizedError } from "../../errors/UnauthorizedError.js";
import { ValidationError } from "../../errors/ValidationError.js";

describe("AutenticacionService", () => {
  let usuarios;
  let usuarioRepository;
  let personaColaboradoraService;
  let personaColaboradoraRepository;
  let colectivoService;
  let colectivoRepository;
  let personas;
  let colectivos;
  let service;

  beforeEach(() => {
    // Los repositorios reales usan MongoDB: en los tests de servicio se reemplazan por mocks
    usuarios = [];
    personas = new Map();
    colectivos = new Map();
    usuarioRepository = {
      buscarUsuarioPorEmail: jest.fn(async (email) => usuarios.find((u) => u.email === email.trim().toLowerCase()) ?? null),
      buscarUsuarioPorId: jest.fn(async (id) => usuarios.find((u) => u.id === id) ?? null),
      guardarUsuario: jest.fn(async (usuario) => {
        usuario.id ??= `usuario-${usuarios.length + 1}`;
        usuarios.push(usuario);
        return usuario;
      }),
    };
    personaColaboradoraService = {
      crearPersonaColaboradora: jest.fn(async (datos) => {
        const persona = { id: "persona-1", ...datos };
        personas.set(persona.id, persona);
        return persona;
      }),
    };
    personaColaboradoraRepository = {
      buscarPersonaPorId: jest.fn(async (id) => personas.get(id) ?? null),
      eliminarPersona: jest.fn(async () => true),
    };
    colectivoService = {
      crearColectivo: jest.fn(async (datos) => {
        const colectivo = { id: "colectivo-1", ...datos };
        colectivos.set(colectivo.id, colectivo);
        return colectivo;
      }),
    };
    colectivoRepository = {
      buscarColectivoPorId: jest.fn(async (id) => colectivos.get(id) ?? null),
      eliminarColectivo: jest.fn(async () => true),
    };

    service = new AutenticacionService({
      usuarioRepository,
      personaColaboradoraService,
      personaColaboradoraRepository,
      colectivoService,
      colectivoRepository,
      // bcrypt y JWT se reemplazan por versiones falsas y deterministas
      hasheador: {
        hashear: async (password) => `hash:${password}`,
        coincide: async (password, hash) => hash === `hash:${password}`,
      },
      emisorDeTokens: {
        emitir: (datos) => `token:${JSON.stringify(datos)}`,
        verificar: (token) => {
          if (!token.startsWith("token:")) throw new UnauthorizedError("El token de sesión no es válido");
          return JSON.parse(token.slice("token:".length));
        },
      },
    });
  });

  const registroPersona = { email: "Ana@Mail.com", password: "secreto123", nombre: "Ana", apellido: "Gómez" };
  const registroColectivo = { email: "semillas@mail.com", password: "secreto123", nombre: "Semillas", descripcion: "Huertas", tipo: "ONG" };

  describe("registrarPersonaColaboradora", () => {
    it("crea la persona con sus datos y un usuario asociado, y devuelve la sesión", async () => {
      const resultado = await service.registrarPersonaColaboradora(registroPersona);

      expect(personaColaboradoraService.crearPersonaColaboradora).toHaveBeenCalledWith({ nombre: "Ana", apellido: "Gómez" });
      expect(resultado.personaColaboradora.id).toBe("persona-1");
      expect(resultado.usuario).toEqual({
        id: "usuario-1",
        email: "ana@mail.com",
        rol: RolUsuario.PERSONA_COLABORADORA,
        colectivoId: null,
        personaColaboradoraId: "persona-1",
        nombreVisible: "Ana Gómez",
      });
      expect(resultado.token).toBeDefined();
    });

    it("guarda el hash de la contraseña, nunca la contraseña", async () => {
      const resultado = await service.registrarPersonaColaboradora(registroPersona);

      expect(usuarios[0].passwordHash).toBe("hash:secreto123");
      expect(JSON.stringify(resultado)).not.toContain("secreto123");
    });

    it("rechaza un email ya registrado (sin distinguir mayúsculas) sin crear la persona", async () => {
      await service.registrarPersonaColaboradora(registroPersona);
      personaColaboradoraService.crearPersonaColaboradora.mockClear();

      await expect(service.registrarPersonaColaboradora({ ...registroPersona, email: "ANA@mail.com" })).rejects.toThrow(ConflictError);
      expect(personaColaboradoraService.crearPersonaColaboradora).not.toHaveBeenCalled();
    });

    it("valida el email y la contraseña antes de crear nada", async () => {
      await expect(service.registrarPersonaColaboradora({ ...registroPersona, email: "no-es-email" })).rejects.toThrow(ValidationError);
      await expect(service.registrarPersonaColaboradora({ ...registroPersona, password: "corta" })).rejects.toThrow(ValidationError);

      expect(personaColaboradoraService.crearPersonaColaboradora).not.toHaveBeenCalled();
    });

    it("si no se puede guardar el usuario, borra la persona recién creada", async () => {
      usuarioRepository.guardarUsuario.mockRejectedValueOnce(Object.assign(new Error("E11000"), { code: 11000 }));

      await expect(service.registrarPersonaColaboradora(registroPersona)).rejects.toThrow(ConflictError);
      expect(personaColaboradoraRepository.eliminarPersona).toHaveBeenCalledWith("persona-1");
    });

    it("si los datos de la persona son inválidos no crea el usuario", async () => {
      personaColaboradoraService.crearPersonaColaboradora.mockRejectedValueOnce(new ValidationError("datos inválidos"));

      await expect(service.registrarPersonaColaboradora(registroPersona)).rejects.toThrow(ValidationError);
      expect(usuarioRepository.guardarUsuario).not.toHaveBeenCalled();
    });
  });

  describe("registrarColectivo", () => {
    it("crea el colectivo y un usuario de colectivo, y devuelve la sesión", async () => {
      const resultado = await service.registrarColectivo(registroColectivo);

      expect(colectivoService.crearColectivo).toHaveBeenCalledWith({ nombre: "Semillas", descripcion: "Huertas", tipo: "ONG" });
      expect(resultado.usuario).toMatchObject({ rol: RolUsuario.COLECTIVO, colectivoId: "colectivo-1", personaColaboradoraId: null });
      expect(resultado.usuario.nombreVisible).toBe("Semillas");
      expect(resultado.colectivo.id).toBe("colectivo-1");
    });

    it("si no se puede guardar el usuario, borra el colectivo recién creado", async () => {
      usuarioRepository.guardarUsuario.mockRejectedValueOnce(new Error("se cayó la base"));

      await expect(service.registrarColectivo(registroColectivo)).rejects.toThrow("se cayó la base");
      expect(colectivoRepository.eliminarColectivo).toHaveBeenCalledWith("colectivo-1");
    });
  });

  describe("iniciarSesion", () => {
    beforeEach(async () => {
      await service.registrarPersonaColaboradora(registroPersona);
    });

    it("con email y contraseña correctos devuelve un token y los datos del usuario", async () => {
      const resultado = await service.iniciarSesion({ email: "ana@mail.com", password: "secreto123" });

      expect(resultado.usuario.personaColaboradoraId).toBe("persona-1");
      expect(resultado.usuario.nombreVisible).toBe("Ana Gómez");
      expect(service.verificarToken(resultado.token)).toEqual({
        id: "usuario-1",
        rol: RolUsuario.PERSONA_COLABORADORA,
        colectivoId: null,
        personaColaboradoraId: "persona-1",
      });
    });

    it("resuelve el nombre del colectivo al iniciar sesión", async () => {
      await service.registrarColectivo(registroColectivo);
      const resultado = await service.iniciarSesion({
        email: registroColectivo.email,
        password: registroColectivo.password,
      });

      expect(resultado.usuario.nombreVisible).toBe("Semillas");
    });

    it("responde lo mismo si el email no existe o si la contraseña es incorrecta", async () => {
      await expect(service.iniciarSesion({ email: "nadie@mail.com", password: "secreto123" }))
        .rejects.toThrow("Email o contraseña incorrectos");
      await expect(service.iniciarSesion({ email: "ana@mail.com", password: "otra-clave" }))
        .rejects.toThrow("Email o contraseña incorrectos");
    });

    it("rechaza credenciales que no son texto sin consultar la base", async () => {
      usuarioRepository.buscarUsuarioPorEmail.mockClear();

      await expect(service.iniciarSesion({ email: { $ne: null }, password: "x" })).rejects.toThrow(UnauthorizedError);
      await expect(service.iniciarSesion()).rejects.toThrow(UnauthorizedError);
      expect(usuarioRepository.buscarUsuarioPorEmail).not.toHaveBeenCalled();
    });
  });

  describe("obtenerSesion", () => {
    it("devuelve los datos públicos del usuario, sin el hash de la contraseña", async () => {
      await service.registrarPersonaColaboradora(registroPersona);

      const sesion = await service.obtenerSesion("usuario-1");

      expect(sesion).toMatchObject({ id: "usuario-1", email: "ana@mail.com" });
      expect(sesion.nombreVisible).toBe("Ana Gómez");
      expect(sesion).not.toHaveProperty("passwordHash");
    });

    it("prioriza el nombre de fantasía y usa el usuario de cuenta si faltan nombres", async () => {
      await service.registrarPersonaColaboradora({
        ...registroPersona,
        nombreFantasia: "Anag",
      });
      const resultadoConNombreFantasia = await service.iniciarSesion({
        email: registroPersona.email,
        password: registroPersona.password,
      });

      expect(resultadoConNombreFantasia.usuario.nombreVisible).toBe("Anag");

      const registroConCuenta = {
        email: "github@mail.com",
        password: "secreto123",
        cuentas: [{ tipo: "GitHub", nombreUsuario: "ana-dev" }],
      };
      await service.registrarPersonaColaboradora(registroConCuenta);
      const resultadoConCuenta = await service.iniciarSesion({
        email: registroConCuenta.email,
        password: registroConCuenta.password,
      });

      expect(resultadoConCuenta.usuario.nombreVisible).toBe("ana-dev");
    });

    it("lanza UnauthorizedError si el usuario ya no existe", async () => {
      await expect(service.obtenerSesion("usuario-99")).rejects.toThrow(UnauthorizedError);
    });
  });

  it("verificarToken rechaza un token inválido", () => {
    expect(() => service.verificarToken("cualquier-cosa")).toThrow(UnauthorizedError);
  });
});

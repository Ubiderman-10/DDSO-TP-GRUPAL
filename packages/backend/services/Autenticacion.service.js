import { Usuario, RolUsuario } from "../domain/Usuario.js";
import { ConflictError } from "../errors/ConflictError.js";
import { UnauthorizedError } from "../errors/UnauthorizedError.js";

const MENSAJE_CREDENCIALES_INVALIDAS = "Email o contraseña incorrectos";

function nombreVisibleDePersona(persona) {
  const nombreFantasia = typeof persona.nombreFantasia === "string" ? persona.nombreFantasia.trim() : "";
  const nombreCompleto = [persona.nombre, persona.apellido]
    .filter((parte) => typeof parte === "string" && parte.trim())
    .map((parte) => parte.trim())
    .join(" ");
  const nombreDeCuenta = persona.cuentas?.find((cuenta) => typeof cuenta.nombreUsuario === "string")?.nombreUsuario;
  return nombreFantasia || nombreCompleto || nombreDeCuenta || "Persona colaboradora";
}

export class AutenticacionService {
  constructor({
    usuarioRepository,
    personaColaboradoraService,
    personaColaboradoraRepository,
    colectivoService,
    colectivoRepository,
    hasheador,
    emisorDeTokens,
  }) {
    this.usuarioRepository = usuarioRepository;
    this.personaColaboradoraService = personaColaboradoraService;
    this.personaColaboradoraRepository = personaColaboradoraRepository;
    this.colectivoService = colectivoService;
    this.colectivoRepository = colectivoRepository;
    this.hasheador = hasheador;
    this.emisorDeTokens = emisorDeTokens;
  }

  // El registro crea la persona (con las mismas reglas que el alta de siempre) y su usuario
  async registrarPersonaColaboradora({ email, password, ...datosPersona }) {
    const emailNormalizado = await this._validarCredencialesNuevas(email, password);

    const persona = await this.personaColaboradoraService.crearPersonaColaboradora(datosPersona);
    const usuario = await this._crearUsuario(
      { email: emailNormalizado, password, rol: RolUsuario.PERSONA_COLABORADORA, personaColaboradora: persona.id },
      () => this.personaColaboradoraRepository.eliminarPersona(persona.id),
    );

    return { ...(await this._sesionDe(usuario, persona)), personaColaboradora: persona };
  }

  async registrarColectivo({ email, password, ...datosColectivo }) {
    const emailNormalizado = await this._validarCredencialesNuevas(email, password);

    const colectivo = await this.colectivoService.crearColectivo(datosColectivo);
    const usuario = await this._crearUsuario(
      { email: emailNormalizado, password, rol: RolUsuario.COLECTIVO, colectivo: colectivo.id },
      () => this.colectivoRepository.eliminarColectivo(colectivo.id),
    );

    return { ...(await this._sesionDe(usuario, colectivo)), colectivo };
  }

  // El mismo mensaje si el email no existe o si la contraseña no coincide: no se revela qué emails están registrados
  async iniciarSesion({ email, password } = {}) {
    if (typeof email !== "string" || typeof password !== "string") {
      throw new UnauthorizedError(MENSAJE_CREDENCIALES_INVALIDAS);
    }

    const usuario = await this.usuarioRepository.buscarUsuarioPorEmail(email);
    const coincide = usuario ? await this.hasheador.coincide(password, usuario.passwordHash) : false;
    if (!coincide) {
      throw new UnauthorizedError(MENSAJE_CREDENCIALES_INVALIDAS);
    }

    return this._sesionDe(usuario);
  }

  async obtenerSesion(usuarioId) {
    const usuario = await this.usuarioRepository.buscarUsuarioPorId(usuarioId);
    if (!usuario) {
      throw new UnauthorizedError("La sesión ya no es válida: el usuario no existe");
    }
    return this._datosPublicosDe(usuario);
  }

  // Lo usa el middleware: de un token válido saca quién opera (lo que queda en req.usuario)
  verificarToken(token) {
    const { sub, rol, colectivoId = null, personaColaboradoraId = null } = this.emisorDeTokens.verificar(token);
    return { id: sub, rol, colectivoId, personaColaboradoraId };
  }

  async _validarCredencialesNuevas(email, password) {
    const emailNormalizado = Usuario.normalizarEmail(email);
    Usuario.validarPassword(password);

    if (await this.usuarioRepository.buscarUsuarioPorEmail(emailNormalizado)) {
      throw new ConflictError("Ya existe un usuario registrado con ese email");
    }
    return emailNormalizado;
  }

  // Si el usuario no se puede guardar, se deshace la entidad recién creada para no dejarla huérfana
  async _crearUsuario({ password, ...datos }, deshacerEntidad) {
    try {
      const usuario = new Usuario({ ...datos, passwordHash: await this.hasheador.hashear(password) });
      return await this.usuarioRepository.guardarUsuario(usuario);
    } catch (error) {
      await deshacerEntidad().catch(() => {});
      if (error.code === 11000) {
        throw new ConflictError("Ya existe un usuario registrado con ese email");
      }
      throw error;
    }
  }

  async _sesionDe(usuario, entidad = null) {
    const { id, rol, colectivoId, personaColaboradoraId } = usuario.datosDeSesion();
    const token = this.emisorDeTokens.emitir({ sub: id, rol, colectivoId, personaColaboradoraId });
    return { token, usuario: await this._datosPublicosDe(usuario, entidad) };
  }

  // Nunca sale el hash de la contraseña
  async _datosPublicosDe(usuario, entidad = null) {
    const datosSesion = usuario.datosDeSesion();
    const esColectivo = usuario.rol === RolUsuario.COLECTIVO;
    const entidadAsociada =
      entidad ??
      (esColectivo
        ? await this.colectivoRepository.buscarColectivoPorId(datosSesion.colectivoId)
        : await this.personaColaboradoraRepository.buscarPersonaPorId(datosSesion.personaColaboradoraId));

    if (!entidadAsociada) {
      throw new UnauthorizedError("La cuenta asociada ya no existe");
    }

    return {
      ...datosSesion,
      email: usuario.email,
      nombreVisible: esColectivo ? entidadAsociada.nombre : nombreVisibleDePersona(entidadAsociada),
    };
  }
}

import { ConflictError } from "../errors/ConflictError.js";
import { ValidationError } from "../errors/ValidationError.js";
import { NotFoundError } from "../errors/NotFoundError.js";

// Una persona puede mantenerse anónima, pero tiene que poder identificarse de alguna forma:
// nombre de fantasía, una cuenta de GitHub o GitLab, o nombre y apellido juntos
function validarQuePuedeIdentificarse({ nombreFantasia, nombre, apellido, cuentas }) {
  const tieneNombreFantasia = typeof nombreFantasia === "string" && nombreFantasia.trim() !== "";
  const tieneNombreCompleto = Boolean(nombre) && Boolean(apellido);
  if (!tieneNombreFantasia && cuentas.length === 0 && !tieneNombreCompleto) {
    throw new ValidationError(
      "La persona colaboradora debe tener un nombre de fantasía, una cuenta, o nombre y apellido",
    );
  }
}

const mismaCuenta = (a, b) => a.tipo === b.tipo && a.nombreUsuario.toLowerCase() === b.nombreUsuario.toLowerCase();

// Una referencia puede venir como entidad, como documento poblado o como id suelto
const idDe = (referencia) => String(referencia?._id ?? referencia?.id ?? referencia);

export class PersonaColaboradora {
  constructor({
    nombreFantasia,
    nombre,
    apellido,
    pronombres = [],
    presentacion,
    cuentas = [],
    mediosDeContacto = [],
    aceptaMensajeriaInterna = false,
    habilidades = [],
    postulaciones = [],
    notificacionesRecibidas = [],
  }) {
    validarQuePuedeIdentificarse({ nombreFantasia, nombre, apellido, cuentas });

    this.nombreFantasia = nombreFantasia;
    this.nombre = nombre;
    this.apellido = apellido;
    this.pronombres = pronombres;
    this.presentacion = presentacion;
    this.cuentas = cuentas;
    this.mediosDeContacto = mediosDeContacto;
    this.aceptaMensajeriaInterna = aceptaMensajeriaInterna;
    this.habilidades = habilidades;
    this.postulaciones = Array.isArray(postulaciones) ? [...postulaciones] : [];
    this.notificacionesRecibidas = Array.isArray(notificacionesRecibidas)
      ? [...notificacionesRecibidas]
      : [];
  }

  tieneHabilidad(habilidad) {
    return this.habilidades.some((h) => h.codigo === habilidad.codigo);
  }

  agregarHabilidad(habilidad) {
    if (this.tieneHabilidad(habilidad)) {
      throw new ConflictError(`La persona ya tiene la habilidad ${habilidad.codigo}`);
    }
    this.habilidades.push(habilidad);
  }

  agregarPostulacion(postulacion) {
    if (!postulacion) {
      throw new ValidationError("La postulación a agregar no puede ser nula");
    }
    this.postulaciones.push(postulacion);
  }

  agregarCuenta(cuenta) {
    this.cuentas.push(cuenta);
  }

  tieneMedioDeContacto(medioDeContacto) {
    return this.mediosDeContacto.some((m) => m.esIgualA(medioDeContacto));
  }

  agregarMedioDeContacto(medioDeContacto) {
    if (this.tieneMedioDeContacto(medioDeContacto)) {
      throw new ConflictError(
        `La persona ya tiene registrado el medio de contacto ${medioDeContacto.tipo}: ${medioDeContacto.valor}`,
      );
    }
    this.mediosDeContacto.push(medioDeContacto);
  }

  // Los datos de contacto quedan a disposición de un colectivo recién cuando acepta una postulación
  // de la persona a uno de sus proyectos. Pendiente, rechazada o dada de baja no alcanza.
  puedeVerDatosPersonales(colectivo) {
    if (!colectivo) {
      return false;
    }
    return this.postulaciones.some(
      (postulacion) =>
        postulacion.estaAceptada() && idDe(postulacion.proyecto?.colectivo) === idDe(colectivo),
    );
  }

  recibirNotificacion(notificacion) {
    if (!notificacion) {
      throw new ValidationError("La notificación a recibir no puede ser nula");
    }
    this.notificacionesRecibidas.push(notificacion);
  }

  // --- Edición del perfil ---

  // Los campos que no vienen en "cambios" conservan su valor actual. El resultado tiene que seguir
  // cumpliendo la regla de identificación: no se puede quedar sin ninguna forma de identificarse.
  actualizarDatos(cambios = {}) {
    const datos = {
      nombreFantasia: cambios.nombreFantasia ?? this.nombreFantasia,
      nombre: cambios.nombre ?? this.nombre,
      apellido: cambios.apellido ?? this.apellido,
      pronombres: cambios.pronombres ?? this.pronombres,
      presentacion: cambios.presentacion ?? this.presentacion,
      aceptaMensajeriaInterna: cambios.aceptaMensajeriaInterna ?? this.aceptaMensajeriaInterna,
    };

    if (!Array.isArray(datos.pronombres) || datos.pronombres.some((p) => typeof p !== "string")) {
      throw new ValidationError("Los pronombres deben ser una lista de textos");
    }
    if (typeof datos.aceptaMensajeriaInterna !== "boolean") {
      throw new ValidationError("aceptaMensajeriaInterna debe ser true o false");
    }
    validarQuePuedeIdentificarse({ ...datos, cuentas: this.cuentas });

    Object.assign(this, datos);
  }

  reemplazarMediosDeContacto(mediosDeContacto) {
    mediosDeContacto.forEach((medio, i) => {
      if (mediosDeContacto.slice(0, i).some((otro) => otro.esIgualA(medio))) {
        throw new ConflictError(`El medio de contacto ${medio.tipo}: ${medio.valor} está repetido`);
      }
    });
    this.mediosDeContacto = mediosDeContacto;
  }

  reemplazarCuentas(cuentas) {
    cuentas.forEach((cuenta, i) => {
      if (cuentas.slice(0, i).some((otra) => mismaCuenta(otra, cuenta))) {
        throw new ConflictError(`La cuenta ${cuenta.tipo}: ${cuenta.nombreUsuario} está repetida`);
      }
    });
    // Sin cuentas, la persona tiene que seguir identificándose por nombre de fantasía o por nombre y apellido
    validarQuePuedeIdentificarse({
      nombreFantasia: this.nombreFantasia,
      nombre: this.nombre,
      apellido: this.apellido,
      cuentas,
    });
    this.cuentas = cuentas;
  }

  quitarHabilidad(codigo) {
    if (!this.habilidades.some((h) => h.codigo === codigo)) {
      throw new NotFoundError(`La persona no tiene la habilidad ${codigo}`);
    }
    this.habilidades = this.habilidades.filter((h) => h.codigo !== codigo);
  }
}

import { Habilidad } from "../domain/Habilidad.js";
import { ConflictError } from "../errors/ConflictError.js";
import { ValidationError } from "../errors/ValidationError.js";

export class HabilidadService {
  constructor(repository) {
    this._repository = repository;
  }

  // El código no lo elige quien crea la habilidad: es el título normalizado
  async crearHabilidad({ titulo, descripcion }) {
    const codigo = Habilidad.codigoDesdeTitulo(titulo);
    if (!codigo) {
      throw new ValidationError("La habilidad debe tener un título con letras o números");
    }

    const habilidad = new Habilidad({ titulo, codigo, descripcion });

    const existente = await this._repository.buscarHabilidadPorCodigo(habilidad.codigo);
    if (existente) {
      throw new ConflictError(`Ya existe una habilidad con el código ${habilidad.codigo}`);
    }

    return await this._repository.guardarHabilidad(habilidad);
  }

  async listarHabilidades() {
    return await this._repository.buscarTodasLasHabilidades();
  }

  async buscarHabilidadPorCodigo(codigo) {
    return await this._repository.buscarHabilidadPorCodigo(codigo);
  }
}

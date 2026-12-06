import { ValidationError } from "../errors/ValidationError.js"

export class Habilidad {
  // El código de una habilidad es su título normalizado en snake_case:
  // sin tildes, en minúsculas y con "_" en lugar de espacios y símbolos.
  // Devuelve "" si el título no tiene ninguna letra ni número.
  static codigoDesdeTitulo(titulo) {
    if (typeof titulo !== "string") {
      return "";
    }

    return titulo
      .normalize("NFD")
      .replace(/\p{M}/gu, "") // quita las tildes y demás marcas que separó NFD
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "");
  }

  constructor({ titulo, codigo, descripcion }) {
    if (!titulo || !codigo) {
      throw new ValidationError("La habilidad debe tener un titulo y un codigo");
    }

    this.titulo = titulo;
    this.codigo = codigo;
    this.descripcion = descripcion;
  }
}

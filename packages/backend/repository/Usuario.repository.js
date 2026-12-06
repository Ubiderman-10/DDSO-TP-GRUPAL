import mongoose from "mongoose";
import { UsuarioModel } from "../schemas/usuarioSchema.js";

export class UsuarioRepository {
  constructor(model = UsuarioModel) {
    this.model = model;
  }

  async buscarUsuarioPorEmail(email) {
    // Solo se consulta con un texto: un objeto como { "$ne": null } cambiaría el filtro (inyección NoSQL)
    if (typeof email !== "string") {
      return null;
    }
    return await this.model.findOne({ email: email.trim().toLowerCase() });
  }

  async buscarUsuarioPorId(id) {
    if (!mongoose.isObjectIdOrHexString(id)) {
      return null; // un id con formato inválido no puede existir
    }
    return await this.model.findById(id);
  }

  async guardarUsuario(usuario) {
    // Un documento leído de la base se actualiza; una entidad nueva se inserta
    const documento = usuario instanceof this.model ? usuario : new this.model(usuario);
    await documento.save(); // valida contra el Schema
    return documento;
  }
}

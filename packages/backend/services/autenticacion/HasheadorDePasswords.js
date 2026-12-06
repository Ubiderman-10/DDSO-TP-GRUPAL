import bcrypt from "bcryptjs";

// Adaptador sobre bcrypt: el service no conoce la librería y en los tests se reemplaza por uno falso
export class HasheadorDePasswords {
  constructor({ rondas = 10 } = {}) {
    this.rondas = rondas;
  }

  async hashear(password) {
    return await bcrypt.hash(password, this.rondas);
  }

  async coincide(password, hash) {
    return await bcrypt.compare(password, hash);
  }
}

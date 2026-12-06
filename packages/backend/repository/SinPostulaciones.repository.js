// Repositorio "nulo": se comporta como si no existiera ninguna postulación.
// Sirve para armar servicios en tests que no se ocupan de las postulaciones.
export class SinPostulacionesRepository {
  async contarAceptadasDePerfil() {
    return 0;
  }

  async contarAceptadasPorPerfil() {
    return new Map();
  }

  async buscarAceptadasDeProyecto() {
    return [];
  }

  async rechazarPendientesDePerfil() {
    return 0;
  }

  async rechazarPendientesDeProyecto() {
    return 0;
  }
}

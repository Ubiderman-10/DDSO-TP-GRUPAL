// Planificador del cierre automático de proyectos (req. adicional 10). Revisa cada tanto si algún proyecto
// cumplió su fecha de cierre programada y lo cierra (ProyectoService.cerrarProyectosVencidos).
// Corre una vez al arrancar: si el servidor estuvo apagado cuando se cumplió la fecha, se cierra apenas vuelve.
// Devuelve una función para detenerlo.
export function iniciarCierreAutomatico(proyectoService, { intervaloMs = 60_000 } = {}) {
  let corriendo = false;

  const correr = async () => {
    // Si una pasada tarda más que el intervalo, no se pisa con la siguiente
    if (corriendo) return;
    corriendo = true;
    try {
      const cerrados = await proyectoService.cerrarProyectosVencidos();
      if (cerrados > 0) console.log(`Cierre automático: se cerraron ${cerrados} proyecto(s)`);
    } catch (error) {
      console.error("Falló el cierre automático de proyectos:", error);
    } finally {
      corriendo = false;
    }
  };

  correr();
  const temporizador = setInterval(correr, intervaloMs);
  // No mantiene vivo el proceso por sí solo (por ejemplo, al terminar los tests)
  temporizador.unref?.();
  return () => clearInterval(temporizador);
}

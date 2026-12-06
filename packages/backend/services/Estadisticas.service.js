import { EstadoProyecto } from "../domain/Proyecto.js";
import { EstadoPostulacion } from "../domain/Postulacion.js";

// [{ _id: "Aceptada", cantidad: 4 }] → { Pendiente: 0, Aceptada: 4, Rechazada: 0, Baja: 0 }
// Parte de todos los valores del enum: un estado sin datos sale en 0, así la respuesta tiene siempre la misma forma
const cantidadesPorClave = (grupos, claves) => {
  const cantidades = Object.fromEntries(claves.map((clave) => [clave, 0]));
  for (const { _id, cantidad } of grupos) {
    if (_id in cantidades) cantidades[_id] = cantidad;
  }
  return cantidades;
};

const sumar = (numeros) => numeros.reduce((total, n) => total + n, 0);

// Estadísticas globales de la plataforma: solo números agregados, para un endpoint público
export class EstadisticasService {
  constructor(estadisticasRepository) {
    this.estadisticasRepository = estadisticasRepository;
  }

  async obtenerEstadisticas(ahora = new Date()) {
    // Son consultas independientes: se lanzan juntas y la respuesta tarda lo que la más lenta
    const [proyectosPorEstado, recibiendoPostulaciones, colectivos, personasColaboradoras, perfiles, postulacionesPorEstado, habilidadesMasPedidas] =
      await Promise.all([
        this.estadisticasRepository.contarProyectosPorEstado(),
        this.estadisticasRepository.contarProyectosRecibiendoPostulaciones(ahora),
        this.estadisticasRepository.contarColectivos(),
        this.estadisticasRepository.contarPersonasColaboradoras(),
        this.estadisticasRepository.contarPerfiles(),
        this.estadisticasRepository.contarPostulacionesPorEstado(),
        this.estadisticasRepository.habilidadesMasPedidas(),
      ]);

    const proyectos = cantidadesPorClave(proyectosPorEstado, Object.values(EstadoProyecto));
    const postulaciones = cantidadesPorClave(postulacionesPorEstado, Object.values(EstadoPostulacion));

    return {
      proyectos: {
        total: sumar(Object.values(proyectos)),
        publicados: proyectos[EstadoProyecto.PUBLICADO],
        cerrados: proyectos[EstadoProyecto.CERRADO],
        recibiendoPostulaciones,
      },
      colectivos,
      personasColaboradoras,
      perfiles,
      postulaciones: {
        total: sumar(Object.values(postulaciones)),
        porEstado: postulaciones,
        // Las colaboraciones (postulaciones aceptadas) son las que figuran en los proyectos
        colaboracionesActivas: postulaciones[EstadoPostulacion.ACEPTADA],
        anonimas: sumar(postulacionesPorEstado.map((grupo) => grupo.anonimas ?? 0)),
      },
      habilidadesMasPedidas,
      generadoEl: ahora,
    };
  }
}

import { cliente } from "./cliente";

const cuerpo = ({ data }) => data;

// Solo se mandan los filtros con valor: un parámetro vacío no filtra
const sinVacios = (filtros) => Object.fromEntries(Object.entries(filtros).filter(([, valor]) => valor));

// Proyectos para la persona de la sesión, con coincidencia, habilidades faltantes y cupos de cada perfil.
// Filtros: texto, habilidades (lista de códigos: viajan separados por coma), unidadCompromiso y modalidad (claves del
// enumerado) y orden por fecha de alta ("recientes" o "antiguos")
export const buscarProyectosParaMi = ({ habilidades = [], ...filtros } = {}) =>
  cliente.get("/proyectos/compatibles", { params: sinVacios({ ...filtros, habilidades: habilidades.join(",") }) }).then(cuerpo);

// Listado general (para quien no es persona colaboradora): de los más recientes a los más antiguos
export const listarProyectos = ({ texto, page = 1, limit = 10 } = {}) =>
  cliente.get("/proyectos", { params: sinVacios({ texto, page, limit }) }).then(cuerpo);

// Solo para el colectivo dueño del proyecto
export const buscarColaboradoras = (proyectoId, perfilId) =>
  cliente
    .get(`/colectivos/proyectos/${encodeURIComponent(proyectoId)}/perfiles/${encodeURIComponent(perfilId)}/colaboradores`)
    .then(cuerpo);
import { cliente } from "./cliente";

const BASE = "/personas-colaboradoras/me";
const cuerpo = ({ data }) => data;

export const obtenerMiPerfil = () => cliente.get(BASE).then(cuerpo);
export const actualizarMisDatos = (cambios) => cliente.patch(BASE, cambios).then(cuerpo);
export const reemplazarMisCuentas = (cuentas) => cliente.put(`${BASE}/cuentas`, { cuentas }).then(cuerpo);
export const reemplazarMisMedios = (mediosDeContacto) =>
  cliente.put(`${BASE}/medios-de-contacto`, { mediosDeContacto }).then(cuerpo);
export const agregarMiHabilidad = (habilidadCodigo) =>
  cliente.post(`${BASE}/habilidades`, { habilidadCodigo }).then(cuerpo);
export const quitarMiHabilidad = (codigo) =>
  cliente.delete(`${BASE}/habilidades/${encodeURIComponent(codigo)}`).then(cuerpo);

export const listarHabilidades = () => cliente.get("/habilidades").then(cuerpo);

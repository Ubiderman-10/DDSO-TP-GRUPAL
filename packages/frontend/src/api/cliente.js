import axios from "axios";
import { borrarToken, leerToken } from "../auth/almacenToken";

export const cliente = axios.create({
  baseURL: process.env.REACT_APP_API_URL || "http://localhost:8000",
});

let avisarSesionCaducada = () => {};

// Devuelve la función para dejar de escuchar
export function alCaducarSesion(callback) {
  avisarSesionCaducada = callback;
  return () => {
    avisarSesionCaducada = () => {};
  };
}

cliente.interceptors.request.use((config) => {
  const token = leerToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

cliente.interceptors.response.use(
  (respuesta) => respuesta,
  (error) => {
    // Un 401 sin token es un login fallido: la sesión sólo caduca si se mandó uno
    if (error.response?.status === 401 && error.config?.headers?.Authorization) {
      borrarToken();
      avisarSesionCaducada();
    }
    return Promise.reject(error);
  },
);

// El errorHandler del backend siempre responde { status, message }
export function mensajeDeError(error) {
  if (error.response?.data?.message) {
    return error.response.data.message;
  }
  if (error.response?.data?.error) {
    return error.response.data.error;
  }
  if (error.request && !error.response) {
    return "No pudimos conectarnos con el servidor. Probá de nuevo en unos minutos.";
  }
  return "Ocurrió un error inesperado.";
}

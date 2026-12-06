const CLAVE = "codigo-a-voluntad.token";

export const leerToken = () => localStorage.getItem(CLAVE);
export const guardarToken = (token) => localStorage.setItem(CLAVE, token);
export const borrarToken = () => localStorage.removeItem(CLAVE);

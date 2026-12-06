import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import * as autenticacion from "../api/autenticacion";
import { alCaducarSesion } from "../api/cliente";
import { borrarToken, guardarToken, leerToken } from "./almacenToken";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(null);
  // Con un token guardado todavía no sabemos quién es: las rutas privadas esperan a /auth/me
  const [cargando, setCargando] = useState(() => Boolean(leerToken()));

  const cerrarSesion = useCallback(() => {
    borrarToken();
    setUsuario(null);
  }, []);

  const abrirSesion = useCallback((sesion) => {
    guardarToken(sesion.token);
    setUsuario(sesion.usuario);
  }, []);

  useEffect(() => alCaducarSesion(cerrarSesion), [cerrarSesion]);

  useEffect(() => {
    if (!leerToken()) {
      return undefined;
    }
    let cancelado = false;
    autenticacion
      .obtenerSesion()
      .then((datos) => {
        if (!cancelado) setUsuario(datos);
      })
      .catch(() => {
        if (!cancelado) setUsuario(null);
      })
      .finally(() => {
        if (!cancelado) setCargando(false);
      });
    return () => {
      cancelado = true;
    };
  }, []);

  const iniciarSesion = useCallback(
    async (credenciales) => abrirSesion(await autenticacion.iniciarSesion(credenciales)),
    [abrirSesion],
  );

  const valor = useMemo(
    () => ({ usuario, cargando, iniciarSesion, abrirSesion, cerrarSesion }),
    [usuario, cargando, iniciarSesion, abrirSesion, cerrarSesion],
  );

  return <AuthContext.Provider value={valor}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const contexto = useContext(AuthContext);
  if (!contexto) {
    throw new Error("useAuth se tiene que usar dentro de un AuthProvider");
  }
  return contexto;
}

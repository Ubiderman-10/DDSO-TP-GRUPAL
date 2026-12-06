import { useEffect, useRef, useState } from "react";
import { mensajeDeError } from "./api/cliente";

// Trae datos del backend al montar y cada vez que cambia `clave` (un texto que resume lo que se pide, por ejemplo
// los filtros). Mientras carga, `datos` es null. Si cambia la clave o la pantalla se desmonta antes de que llegue
// la respuesta, la respuesta vieja se descarta
export function useCarga(cargar, clave = "") {
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState("");
  const [intento, setIntento] = useState(0);
  const ultimaCarga = useRef(cargar);
  ultimaCarga.current = cargar;

  useEffect(() => {
    let cancelado = false;
    setError("");
    setDatos(null);
    ultimaCarga
      .current()
      .then((respuesta) => {
        if (!cancelado) setDatos(respuesta);
      })
      .catch((e) => {
        if (!cancelado) setError(mensajeDeError(e));
      });
    return () => {
      cancelado = true;
    };
  }, [clave, intento]);

  return { datos, error, reintentar: () => setIntento((n) => n + 1) };
}

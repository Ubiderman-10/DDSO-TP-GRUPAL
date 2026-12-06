import { useState } from "react";
import { mensajeDeError } from "../../api/cliente";

// Estado de una acción contra el backend: en curso, confirmada o fallida
export function useGuardado() {
  const [estado, setEstado] = useState({ guardando: false, error: "", exito: "" });

  // Devuelve el resultado de la acción, o null si falló (el error queda en el estado)
  const guardar = async (accion, mensajeExito) => {
    setEstado({ guardando: true, error: "", exito: "" });
    try {
      const resultado = await accion();
      setEstado({ guardando: false, error: "", exito: mensajeExito });
      return resultado;
    } catch (e) {
      setEstado({ guardando: false, error: mensajeDeError(e), exito: "" });
      return null;
    }
  };

  return { ...estado, guardar };
}

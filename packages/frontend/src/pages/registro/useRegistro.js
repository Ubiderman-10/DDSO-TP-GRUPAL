import { startTransition, useState } from "react";
import { useNavigate } from "react-router-dom";
import { mensajeDeError } from "../../api/cliente";
import { useAuth } from "../../auth/AuthContext";

const LARGO_MINIMO_PASSWORD = 8;

function problemaDeCredenciales({ password, repetir }) {
  if (password.length < LARGO_MINIMO_PASSWORD) {
    return `La contraseña debe tener al menos ${LARGO_MINIMO_PASSWORD} caracteres.`;
  }
  if (password !== repetir) {
    return "Las contraseñas no coinciden.";
  }
  return null;
}

// Un texto vacío no se manda: el backend rechaza, por ejemplo, una ciudad en blanco
export const textoOpcional = (texto) => texto.trim() || undefined;

export function useRegistro(registrar, { destino, aviso }) {
  const { abrirSesion } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);

  const enviar = async ({ credenciales, datos, problema }) => {
    const problemaEncontrado = problemaDeCredenciales(credenciales) ?? problema;
    if (problemaEncontrado) {
      setError(problemaEncontrado);
      return;
    }

    setError("");
    setEnviando(true);
    try {
      const sesion = await registrar({ email: credenciales.email.trim(), password: credenciales.password, ...datos });
      // Juntos en un mismo render: si no, SoloInvitados redirige antes y se pierde el aviso
      startTransition(() => {
        navigate(destino, { replace: true, state: { aviso } });
        abrirSesion(sesion);
      });
    } catch (e) {
      setError(mensajeDeError(e));
      setEnviando(false);
    }
  };

  return { error, enviando, enviar };
}

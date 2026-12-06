import { Navigate, useLocation } from "react-router-dom";
import { Cargando } from "../components/Cargando";
import { MensajeError } from "../components/MensajeError";
import { useAuth } from "./AuthContext";

// Sin `roles` alcanza con tener sesión
export function RutaPrivada({ roles, children }) {
  const { usuario, cargando } = useAuth();
  const location = useLocation();

  if (cargando) {
    return <Cargando />;
  }
  if (!usuario) {
    return <Navigate to="/login" replace state={{ desde: location.pathname }} />;
  }
  if (roles && !roles.includes(usuario.rol)) {
    return <MensajeError mensaje="Esta sección no está disponible para tu tipo de cuenta." />;
  }
  return children;
}

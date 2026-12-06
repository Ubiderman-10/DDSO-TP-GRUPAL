import { Navigate, useLocation } from "react-router-dom";
import { Cargando } from "../components/Cargando";
import { useAuth } from "./AuthContext";

// Login y registro: con sesión abierta se vuelve a la página que se había pedido
export function SoloInvitados({ children }) {
  const { usuario, cargando } = useAuth();
  const location = useLocation();

  if (cargando) {
    return <Cargando />;
  }
  if (usuario) {
    return <Navigate to={location.state?.desde ?? "/"} replace />;
  }
  return children;
}

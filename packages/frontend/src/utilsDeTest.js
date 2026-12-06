import { render } from "@testing-library/react";
import { AxiosError } from "axios";
import { MemoryRouter } from "react-router-dom";
import App from "./App";
import { cliente } from "./api/cliente";
import { AuthProvider } from "./auth/AuthContext";

// Se reemplaza sólo el transporte de Axios: los interceptores del cliente se ejecutan de verdad
export function responderCon(manejador) {
  const pedidos = [];
  cliente.defaults.adapter = async (config) => {
    pedidos.push(config);
    const { status, data } = manejador(config);
    const respuesta = { data, status, statusText: "", headers: {}, config };
    if (status >= 400) {
      throw new AxiosError("Fallo", "ERR_BAD_REQUEST", config, null, respuesta);
    }
    return respuesta;
  };
  return pedidos;
}

export function renderizarEn(ruta) {
  render(
    <MemoryRouter initialEntries={[ruta]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>,
  );
}

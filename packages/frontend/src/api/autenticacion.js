import { cliente } from "./cliente";

export const iniciarSesion = async ({ email, password }) => {
  const { data } = await cliente.post("/auth/login", { email, password });
  return data;
};

export const obtenerSesion = async () => {
  const { data } = await cliente.get("/auth/me");
  return data;
};

export const registrarPersonaColaboradora = async (datos) => {
  const { data } = await cliente.post("/auth/registro/persona-colaboradora", datos);
  return data;
};

export const registrarColectivo = async (datos) => {
  const { data } = await cliente.post("/auth/registro/colectivo", datos);
  return data;
};

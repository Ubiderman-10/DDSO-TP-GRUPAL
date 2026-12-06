import { cliente } from "./cliente";

const cuerpo = ({ data }) => data;
// Las bandejas pueden venir como lista o como página ({ items }): la pantalla siempre recibe una lista
const lista = ({ data }) => (Array.isArray(data) ? data : data?.items ?? []);

// Contacto interno del colectivo de la sesión. Responde { enviados, resultados }: uno por destinataria.
// Si no salió ningún mensaje el backend responde 422 con el mismo detalle
export const contactarColaboradoras = ({ personaColaboradoraIds, perfilId, contenido }) =>
  cliente.post("/colectivos/me/notificaciones", { personaColaboradoraIds, perfilId, contenido }).then(cuerpo);

// Mensajes enviados por el colectivo (el backend los pagina: se traen los últimos 50)
export const listarMensajesEnviados = () =>
  cliente.get("/colectivos/me/notificaciones", { params: { limit: 50 } }).then(lista);

// Mensajes recibidos por la persona colaboradora
export const listarMensajesRecibidos = () => cliente.get("/personas-colaboradoras/me/notificaciones").then(lista);

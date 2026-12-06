import { ValidationError } from "../errors/ValidationError.js";
import { ForbiddenError } from "../errors/ForbiddenError.js";

// Rechaza bodies que no sean un objeto o que traigan campos fuera de la lista permitida
export function validarCamposPermitidos(body, camposPermitidos) {
    if (!body || typeof body !== "object" || Array.isArray(body)) {
        throw new ValidationError("El cuerpo de la request es inválido");
    }
    const camposNoPermitidos = Object.keys(body).filter((campo) => !camposPermitidos.includes(campo));
    if (camposNoPermitidos.length > 0) {
        throw new ValidationError(`Campos no permitidos en la request: ${camposNoPermitidos.join(", ")}`);
    }
}

// Parámetro de query opcional que tiene que ser texto. Un array (?x=a&x=b) o cualquier otra cosa se rechaza:
// así a la consulta de Mongo nunca le llega un objeto armado por quien hace el pedido (inyección NoSQL)
export function textoDeQuery(query, nombre, { maximo = 100 } = {}) {
    const valor = query?.[nombre];
    if (valor === undefined) return undefined;
    if (typeof valor !== "string") {
        throw new ValidationError(`El parámetro ${nombre} debe ser un texto`);
    }
    const limpio = valor.trim();
    if (limpio.length > maximo) {
        throw new ValidationError(`El parámetro ${nombre} no puede tener más de ${maximo} caracteres`);
    }
    return limpio || undefined;
}

// Parámetro de query opcional con una lista de textos separados por coma (?habilidades=a,b). Devuelve siempre un array
// (vacío si no viene), sin vacíos ni repetidos. Sigue siendo texto plano: nunca llega un objeto armado por quien hace el pedido
export function listaDeQuery(query, nombre, { maximoItems = 20, maximoLargo = 100 } = {}) {
    const valor = textoDeQuery(query, nombre, { maximo: maximoItems * (maximoLargo + 1) });
    if (valor === undefined) return [];
    const items = [...new Set(valor.split(",").map((item) => item.trim()).filter(Boolean))];
    if (items.length > maximoItems) {
        throw new ValidationError(`El parámetro ${nombre} no puede tener más de ${maximoItems} valores`);
    }
    if (items.some((item) => item.length > maximoLargo)) {
        throw new ValidationError(`Cada valor del parámetro ${nombre} no puede tener más de ${maximoLargo} caracteres`);
    }
    return items;
}

// Parámetro de query que tiene que ser un valor del enumerado. Acepta la clave (GRATUITA) o el valor ("Gratuita")
// y devuelve siempre el valor, que es lo que se guarda en la base
export function enumeradoDeQuery(query, nombre, enumerado) {
    const valor = textoDeQuery(query, nombre);
    if (valor === undefined) return undefined;
    if (Object.hasOwn(enumerado, valor)) return enumerado[valor];
    if (Object.values(enumerado).includes(valor)) return valor;
    throw new ValidationError(`El parámetro ${nombre} debe ser alguno de: ${Object.keys(enumerado).join(", ")}`);
}

// La persona colaboradora que opera sale de la sesión, igual que el colectivo
export function personaAutenticada(req) {
    const personaColaboradoraId = req.usuario?.personaColaboradoraId;
    if (!personaColaboradoraId) {
        throw new ForbiddenError("Solo una persona colaboradora con sesión iniciada puede realizar esta acción");
    }
    return personaColaboradoraId;
}

// El colectivo que opera sale de la sesión (req.usuario, lo completa el middleware de autenticación), nunca del body ni de la URL
export function colectivoAutenticado(req) {
    const colectivoId = req.usuario?.colectivoId;
    if (!colectivoId) {
        throw new ForbiddenError("Solo un colectivo con sesión iniciada puede realizar esta acción");
    }
    return colectivoId;
}

// Re-exportamos las funciones de sanitización y detección de HTML peligroso
export { contieneHtmlPeligroso, sanitizarHtml } from "../utils/sanitizador.js";
import { contieneHtmlPeligroso } from "../utils/sanitizador.js";

// Valida que un campo de texto no contenga etiquetas HTML peligrosas (script, iframe, etc.)
export function validarSinHtmlPeligroso(texto, nombreCampo = "campo") {
    if (texto && contieneHtmlPeligroso(texto)) {
        throw new ValidationError(`El campo ${nombreCampo} contiene etiquetas HTML peligrosas no permitidas (<script>, <iframe>, etc.)`);
    }
}
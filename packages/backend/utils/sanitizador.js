/**
 * Patrones de etiquetas y atributos HTML considerados peligrosos para ataques XSS
 * (Cross-Site Scripting), inyecciones de iframes, scripts y ejecución remota.
 */
const PATRONES_PELIGROSOS = [
  // Bloques completos con contenido de script, style, iframe, object, embed, applet, form
  /<script\b[^>]*>[\s\S]*?<\/script>/gi,
  /<style\b[^>]*>[\s\S]*?<\/style>/gi,
  /<iframe\b[^>]*>[\s\S]*?<\/iframe>/gi,
  /<object\b[^>]*>[\s\S]*?<\/object>/gi,
  /<embed\b[^>]*>[\s\S]*?<\/embed>/gi,
  /<applet\b[^>]*>[\s\S]*?<\/applet>/gi,
  /<form\b[^>]*>[\s\S]*?<\/form>/gi,

  // Etiquetas individuales / autocontenidas peligrosas
  /<\/?(?:script|iframe|object|embed|applet|style|meta|link|base|form|svg|math)\b[^>]*\/?>/gi,

  // Manejadores de eventos inline (onload, onerror, onclick, onmouseover, etc.)
  /\s+on\w+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi,

  // Pseudoprotocolos ejecutables en URLs (javascript:, data:text/html, vbscript:)
  /\s+(?:href|src|action)\s*=\s*['"]\s*(?:javascript|vbscript|data\s*:\s*text\/html):[^'"]*['"]/gi,
  /(?:javascript|vbscript):[^\s"'>]*/gi,
];

const DETECTOR_HTML_PELIGROSO = /<\/?(?:script|iframe|object|embed|applet|style|meta|link|base|form)\b|\bon\w+\s*=|javascript\s*:/i;

/**
 * Detecta si un valor de texto contiene etiquetas o atributos HTML peligrosos.
 */
export function contieneHtmlPeligroso(valor) {
  if (typeof valor !== "string") return false;
  return DETECTOR_HTML_PELIGROSO.test(valor);
}

/**
 * Sanitiza un texto eliminando cualquier etiqueta o atributo HTML peligroso,
 * preservando el contenido seguro y texto plano.
 */
export function sanitizarHtml(valor) {
  if (typeof valor !== "string") return valor;

  let resultado = valor;
  for (const patron of PATRONES_PELIGROSOS) {
    resultado = resultado.replace(patron, "");
  }

  // Limpia espacios sobrantes generados al quitar atributos: e.g. <a > -> <a>
  resultado = resultado.replace(/<([a-z0-9]+)\s+>/gi, "<$1>");

  return resultado.trim();
}

/**
 * Recorre recursivamente un objeto o array y sanitiza todos los campos textuales.
 */
export function sanitizarObjeto(objeto) {
  if (objeto === null || objeto === undefined) return objeto;

  if (typeof objeto === "string") {
    return sanitizarHtml(objeto);
  }

  if (Array.isArray(objeto)) {
    return objeto.map((item) => sanitizarObjeto(item));
  }

  if (typeof objeto === "object") {
    const sanitizado = {};
    for (const [clave, valor] of Object.entries(objeto)) {
      sanitizado[clave] = sanitizarObjeto(valor);
    }
    return sanitizado;
  }

  return objeto;
}

// Caracteres que XML 1.0 no admite ni escapados (controles como \u0000 o \u0008): un solo título con uno de
// ellos haría que los lectores de RSS rechacen el feed entero, así que se descartan
const CARACTERES_INVALIDOS_XML = /[^\u0009\u000A\u000D\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu;

/**
 * Escapa caracteres reservados para asegurar XML válido según la especificación RSS 2.0.
 */
function escaparXml(texto) {
  if (texto === null || texto === undefined) return "";
  return String(texto)
    .replace(CARACTERES_INVALIDOS_XML, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/**
 * Convierte un objeto Date o string a formato RFC-822 / RFC-1123 para RSS 2.0.
 */
function formatearFechaRfc822(fecha) {
  const d = fecha ? new Date(fecha) : new Date();
  return isNaN(d.getTime()) ? new Date().toUTCString() : d.toUTCString();
}

export class RssService {
  constructor({ colectivoRepository, proyectoRepository, baseUrl = "http://localhost:3000" } = {}) {
    this.colectivoRepository = colectivoRepository;
    this.proyectoRepository = proyectoRepository;
    this.baseUrl = baseUrl.replace(/\/$/, "");
  }

  /**
   * Genera el feed RSS 2.0 en formato XML con los proyectos y colectivos más recientes.
   * baseUrl es el sitio (el frontend): a ahí apuntan los enlaces de cada novedad.
   * feedUrl es la dirección del feed mismo (la API), que es la que se anuncia como rel="self".
   */
  async generarFeed({ baseUrl = this.baseUrl, feedUrl, limite = 30 } = {}) {
    const base = baseUrl.replace(/\/$/, "");
    const urlDelFeed = feedUrl || `${base}/rss`;

    // Obtener proyectos y colectivos
    const [resultadoProyectos, colectivos] = await Promise.all([
      this.proyectoRepository?.buscarProyectosPaginado ? this.proyectoRepository.buscarProyectosPaginado({ page: 1, pageSize: limite }) : { items: [] },
      this.colectivoRepository?.buscarTodosLosColectivos ? this.colectivoRepository.buscarTodosLosColectivos() : [],
    ]);

    const proyectos = resultadoProyectos?.items ?? (Array.isArray(resultadoProyectos) ? resultadoProyectos : []);

    const items = [];

    // Mapear proyectos
    for (const p of proyectos) {
      if (p.eliminado) continue;
      const id = p.id || p._id;
      const fecha = p.fechaAlta || p.createdAt || new Date();
      const nombreColectivo = p.colectivo?.nombre ? ` (${p.colectivo.nombre})` : "";

      items.push({
        titulo: `Nuevo proyecto: ${p.titulo}${nombreColectivo}`,
        link: `${base}/proyectos/${id}`,
        descripcion: p.descripcion || "Sin descripción disponible.",
        categoria: "Proyecto",
        fecha: new Date(fecha),
        guid: `proyecto-${id}`,
      });
    }

    // Mapear colectivos
    for (const c of colectivos) {
      const id = c.id || c._id;
      const fecha = c.createdAt || c.fechaAlta || new Date();
      const tipo = c.tipo?.nombre ? ` [${c.tipo.nombre}]` : "";

      items.push({
        titulo: `Nuevo colectivo: ${c.nombre}${tipo}`,
        // La línea de tiempo es la página pública del colectivo (el listado de proyectos no filtra por colectivo)
        link: `${base}/colectivos/${id}/linea-de-tiempo`,
        descripcion: c.descripcion || "Organización comunitaria registrada en la plataforma.",
        categoria: "Colectivo",
        fecha: new Date(fecha),
        guid: `colectivo-${id}`,
      });
    }

    // Ordenar de más reciente a más antiguo
    items.sort((a, b) => b.fecha - a.fecha);
    const itemsLimitados = items.slice(0, limite);

    const ahora = new Date();
    const fechaCompilacion = formatearFechaRfc822(ahora);

    const itemsXml = itemsLimitados
      .map(
        (item) => `    <item>
      <title>${escaparXml(item.titulo)}</title>
      <link>${escaparXml(item.link)}</link>
      <description>${escaparXml(item.descripcion)}</description>
      <category>${escaparXml(item.categoria)}</category>
      <pubDate>${formatearFechaRfc822(item.fecha)}</pubDate>
      <guid isPermaLink="false">${escaparXml(item.guid)}</guid>
    </item>`
      )
      .join("\n");

    return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Código a Voluntad - Colectivos y Proyectos</title>
    <link>${escaparXml(base)}</link>
    <description>Últimos colectivos y proyectos publicados en la plataforma Código a Voluntad.</description>
    <language>es-AR</language>
    <lastBuildDate>${fechaCompilacion}</lastBuildDate>
    <atom:link href="${escaparXml(urlDelFeed)}" rel="self" type="application/rss+xml" />
${itemsXml ? `${itemsXml}\n` : ""}  </channel>
</rss>`;
  }
}

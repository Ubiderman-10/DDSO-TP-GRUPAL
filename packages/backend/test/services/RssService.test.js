import { RssService } from "../../services/Rss.service.js";

describe("RssService", () => {
  it("genera un feed RSS 2.0 válido con estructura básica", async () => {
    const rssService = new RssService({
      colectivoRepository: { buscarTodosLosColectivos: async () => [] },
      proyectoRepository: { buscarProyectosPaginado: async () => ({ items: [] }) },
      baseUrl: "https://codigoavoluntad.org",
    });

    const xml = await rssService.generarFeed();

    expect(xml).toContain('<?xml version="1.0" encoding="UTF-8"?>');
    expect(xml).toContain('<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">');
    expect(xml).toContain("<title>Código a Voluntad - Colectivos y Proyectos</title>");
    expect(xml).toContain("<link>https://codigoavoluntad.org</link>");
    expect(xml).toContain("<language>es-AR</language>");
    expect(xml).toContain("<lastBuildDate>");
    expect(xml).toContain('rel="self" type="application/rss+xml"');
  });

  it("incluye proyectos y colectivos con sus datos, enlaces y categorías", async () => {
    const fechaVieja = new Date("2026-10-01T12:00:00Z");
    const fechaNueva = new Date("2026-10-15T15:30:00Z");

    const proyecto = {
      _id: "proy-123",
      titulo: "Portal Comunitario",
      descripcion: "Desarrollo de un portal de donaciones",
      fechaAlta: fechaNueva,
      colectivo: { nombre: "Fundación Sol" },
    };

    const colectivo = {
      _id: "col-456",
      nombre: "Asamblea Parque",
      descripcion: "Asamblea barrial de vecinos",
      tipo: { nombre: "Asamblea" },
      createdAt: fechaVieja,
    };

    const rssService = new RssService({
      colectivoRepository: { buscarTodosLosColectivos: async () => [colectivo] },
      proyectoRepository: { buscarProyectosPaginado: async () => ({ items: [proyecto] }) },
      baseUrl: "http://localhost:3000",
    });

    const xml = await rssService.generarFeed();

    // Verificación del proyecto
    expect(xml).toContain("<title>Nuevo proyecto: Portal Comunitario (Fundación Sol)</title>");
    expect(xml).toContain("<link>http://localhost:3000/proyectos/proy-123</link>");
    expect(xml).toContain("<description>Desarrollo de un portal de donaciones</description>");
    expect(xml).toContain("<category>Proyecto</category>");
    expect(xml).toContain('<guid isPermaLink="false">proyecto-proy-123</guid>');

    // Verificación del colectivo
    expect(xml).toContain("<title>Nuevo colectivo: Asamblea Parque [Asamblea]</title>");
    expect(xml).toContain("<link>http://localhost:3000/colectivos/col-456/linea-de-tiempo</link>");
    expect(xml).toContain("<description>Asamblea barrial de vecinos</description>");
    expect(xml).toContain("<category>Colectivo</category>");
    expect(xml).toContain('<guid isPermaLink="false">colectivo-col-456</guid>');
  });

  it("ordena los items cronológicamente de más reciente a más antiguo", async () => {
    const fecha1 = new Date("2026-10-01T10:00:00Z");
    const fecha2 = new Date("2026-10-10T10:00:00Z");
    const fecha3 = new Date("2026-10-20T10:00:00Z");

    const colectivo1 = { _id: "c1", nombre: "Colectivo Uno", createdAt: fecha1 };
    const proyecto2 = { _id: "p2", titulo: "Proyecto Dos", fechaAlta: fecha3 };
    const colectivo3 = { _id: "c3", nombre: "Colectivo Tres", createdAt: fecha2 };

    const rssService = new RssService({
      colectivoRepository: { buscarTodosLosColectivos: async () => [colectivo1, colectivo3] },
      proyectoRepository: { buscarProyectosPaginado: async () => ({ items: [proyecto2] }) },
    });

    const xml = await rssService.generarFeed();

    const posP2 = xml.indexOf("Proyecto Dos");
    const posC3 = xml.indexOf("Colectivo Tres");
    const posC1 = xml.indexOf("Colectivo Uno");

    // fecha3 (más reciente) antes que fecha2, y fecha2 antes que fecha1
    expect(posP2).toBeLessThan(posC3);
    expect(posC3).toBeLessThan(posC1);
  });

  it("escapa adecuadamente caracteres especiales de XML (&, <, >, \", ')", async () => {
    const proyecto = {
      _id: "proy-especial",
      titulo: "Red & Desarrollo <Proyectos 'Solidarios'>",
      descripcion: 'Texto con "comillas" & símbolos <peligrosos>',
      fechaAlta: new Date(),
    };

    const rssService = new RssService({
      colectivoRepository: { buscarTodosLosColectivos: async () => [] },
      proyectoRepository: { buscarProyectosPaginado: async () => ({ items: [proyecto] }) },
    });

    const xml = await rssService.generarFeed();

    expect(xml).toContain("Red &amp; Desarrollo &lt;Proyectos &apos;Solidarios&apos;&gt;");
    expect(xml).toContain("Texto con &quot;comillas&quot; &amp; símbolos &lt;peligrosos&gt;");
    expect(xml).not.toContain("<Proyectos 'Solidarios'>");
  });

  it("ignora proyectos eliminados por baja lógica", async () => {
    const proyectoActivo = { _id: "p-activo", titulo: "Activo", fechaAlta: new Date(), eliminado: false };
    const proyectoEliminado = { _id: "p-eliminado", titulo: "Eliminado", fechaAlta: new Date(), eliminado: true };

    const rssService = new RssService({
      colectivoRepository: { buscarTodosLosColectivos: async () => [] },
      proyectoRepository: { buscarProyectosPaginado: async () => ({ items: [proyectoActivo, proyectoEliminado] }) },
    });

    const xml = await rssService.generarFeed();

    expect(xml).toContain("Nuevo proyecto: Activo");
    expect(xml).not.toContain("Nuevo proyecto: Eliminado");
  });

  describe("dirección del feed (rel=\"self\")", () => {
    const servicio = () =>
      new RssService({
        colectivoRepository: { buscarTodosLosColectivos: async () => [] },
        proyectoRepository: { buscarProyectosPaginado: async () => ({ items: [] }) },
        baseUrl: "https://front.ejemplo.org",
      });

    it("anuncia la dirección que se le pasa (la de la API), distinta de la del sitio", async () => {
      const xml = await servicio().generarFeed({ feedUrl: "https://api.ejemplo.org/rss" });

      expect(xml).toContain('<atom:link href="https://api.ejemplo.org/rss" rel="self" type="application/rss+xml" />');
      expect(xml).toContain("<link>https://front.ejemplo.org</link>");
    });

    it("sin dirección explícita usa la del sitio más /rss", async () => {
      const xml = await servicio().generarFeed();

      expect(xml).toContain('<atom:link href="https://front.ejemplo.org/rss" rel="self"');
    });
  });

  it("descarta los caracteres de control que XML no admite, sin tocar el resto del texto", async () => {
    const proyecto = { _id: "p1", titulo: "Mapa\u0000 de\u0008 comedores\ncomunitarios", descripcion: "Con tilde á y emoji 🍲", fechaAlta: new Date() };
    const rssService = new RssService({
      colectivoRepository: { buscarTodosLosColectivos: async () => [] },
      proyectoRepository: { buscarProyectosPaginado: async () => ({ items: [proyecto] }) },
    });

    const xml = await rssService.generarFeed();

    expect(xml).toContain("Nuevo proyecto: Mapa de comedores\ncomunitarios");
    expect(xml).toContain("Con tilde á y emoji 🍲");
    expect(xml).not.toMatch(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/);
  });
});

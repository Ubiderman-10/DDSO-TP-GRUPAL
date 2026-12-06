import { especificacion } from "../../config/swagger.js";
import { crearColectivoRouter } from "../../routes/Colectivo.routes.js";
import { crearProyectoRoutes } from "../../routes/Proyecto.routes.js";
import { crearPerfilRoutes } from "../../routes/Perfil.routes.js";
import { crearHitoRoutes } from "../../routes/hito.routes.js";
import { crearPersonaColaboradoraRouter } from "../../routes/personaColaboradora.routes.js";
import { crearHabilidadRouter } from "../../routes/habilidad.routes.js";
import { crearAutenticacionRouter } from "../../routes/Autenticacion.routes.js";
import { crearPostulacionesDePerfilRouter, crearPostulacionRouter } from "../../routes/Postulacion.routes.js";
import { crearContactoRouter } from "../../routes/Contacto.routes.js";
import { crearRssRouter } from "../../routes/Rss.routes.js";
import { crearEstadisticasRouter } from "../../routes/Estadisticas.routes.js";
import { crearTimelineRoutes } from "../../routes/Timeline.routes.js";

// Las rutas solo llaman al controller cuando llega un pedido, así que alcanza con uno que no hace nada
const controllerFalso = new Proxy({}, { get: () => () => {} });

// Mismos prefijos con los que index.js monta cada router
const routers = [
  ["/auth", crearAutenticacionRouter(controllerFalso)],
  ["/colectivos", crearColectivoRouter(controllerFalso)],
  ["/colectivos/:colectivoId/linea-de-tiempo", crearTimelineRoutes(controllerFalso)],
  ["/personas-colaboradoras", crearPersonaColaboradoraRouter(controllerFalso)],
  ["/personas-colaboradoras/:id/contacto", crearContactoRouter(controllerFalso)],
  ["/habilidades", crearHabilidadRouter(controllerFalso)],
  ["/proyectos", crearProyectoRoutes(controllerFalso)],
  ["/proyectos/:proyectoId/hitos", crearHitoRoutes(controllerFalso)],
  ["/proyectos/:proyectoId/perfiles", crearPerfilRoutes(controllerFalso)],
  ["/proyectos/:proyectoId/perfiles/:perfilId/postulaciones", crearPostulacionesDePerfilRouter(controllerFalso)],
  ["/postulaciones", crearPostulacionRouter(controllerFalso)],
  ["/rss", crearRssRouter(controllerFalso)],
  ["/estadisticas", crearEstadisticasRouter(controllerFalso)],
];

// "GET /proyectos/:proyectoId" -> "GET /proyectos/{proyectoId}", como se escribe en OpenAPI
const rutasReales = () =>
  routers.flatMap(([prefijo, router]) =>
    router.stack
      .filter((capa) => capa.route)
      .flatMap((capa) =>
        Object.keys(capa.route.methods).map((metodo) => {
          const camino = (prefijo + capa.route.path).replace(/\/$/, "").replace(/:(\w+)/g, "{$1}");
          return `${metodo.toUpperCase()} ${camino}`;
        }),
      ),
  );

describe("Swagger", () => {
  const rutasDocumentadas = () =>
    Object.entries(especificacion.paths).flatMap(([ruta, operaciones]) =>
      Object.keys(operaciones).map((metodo) => `${metodo.toUpperCase()} ${ruta}`),
    );

  it("genera una especificación OpenAPI 3 con título y versión", () => {
    expect(especificacion.openapi).toMatch(/^3\./);
    expect(especificacion.info.title).toBeTruthy();
    expect(especificacion.info.version).toBeTruthy();
  });

  it("documenta los endpoints de la API", () => {
    expect(rutasDocumentadas()).toEqual(
      expect.arrayContaining([
        "GET /health",
        "POST /colectivos",
        "POST /colectivos/me/notificaciones",
        "GET /colectivos/me/notificaciones",
        "POST /proyectos",
        "GET /proyectos/compatibles",
        "PATCH /proyectos/{proyectoId}/cerrarProyecto",
        "POST /personas-colaboradoras",
        "POST /personas-colaboradoras/{id}/medios-de-contacto",
        "GET /personas-colaboradoras/me/notificaciones",
        "POST /habilidades",
      ]),
    );
  });

  it("documenta todas las rutas reales de la API", () => {
    const reales = rutasReales();
    expect(reales.length).toBeGreaterThan(0);

    const sinDocumentar = reales.filter((ruta) => !rutasDocumentadas().includes(ruta));
    expect(sinDocumentar).toEqual([]);
  });

  it("no documenta rutas que ya no existen", () => {
    const reales = rutasReales();
    const fueraDeLosRouters = ["GET /hello", "GET /health"]; // están directo en index.js

    const sobrantes = rutasDocumentadas().filter((ruta) => !reales.includes(ruta) && !fueraDeLosRouters.includes(ruta));
    expect(sobrantes).toEqual([]);
  });

  it("todas las operaciones tienen una etiqueta, un resumen y al menos una respuesta", () => {
    for (const [ruta, operaciones] of Object.entries(especificacion.paths)) {
      for (const [metodo, operacion] of Object.entries(operaciones)) {
        expect([ruta, metodo, operacion.tags?.length > 0]).toEqual([ruta, metodo, true]);
        expect([ruta, metodo, Boolean(operacion.summary)]).toEqual([ruta, metodo, true]);
        expect(Object.keys(operacion.responses).length).toBeGreaterThan(0);
      }
    }
  });

  it("todas las referencias ($ref) apuntan a algo que existe en la especificación", () => {
    const referencias = [...JSON.stringify(especificacion).matchAll(/"\$ref":"#\/([^"]+)"/g)].map((m) => m[1]);
    expect(referencias.length).toBeGreaterThan(0);

    for (const referencia of referencias) {
      const destino = referencia.split("/").reduce((nodo, clave) => nodo?.[clave], especificacion);
      expect([referencia, destino !== undefined]).toEqual([referencia, true]);
    }
  });
});
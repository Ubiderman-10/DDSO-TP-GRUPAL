import path from "node:path";
import { fileURLToPath } from "node:url";
import swaggerJSDoc from "swagger-jsdoc";
import swaggerUi from "swagger-ui-express";

const carpetaDeDocs = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "docs");

// La documentación se escribe en archivos YAML (uno por recurso, en `docs/`) y swagger-jsdoc
// los une en una única especificación OpenAPI. Así no se mezcla con el código de las rutas.
const opciones = {
  definition: {
    openapi: "3.0.3",
    info: {
      title: "Código a Voluntad - API REST",
      version: "2.0.0",
      description:
        "API de la plataforma que conecta colectivos que necesitan software con personas colaboradoras del ámbito del desarrollo.",
    },
    servers: [{ url: "/", description: "Servidor actual" }],
    tags: [
      { name: "Salud", description: "Estado del servicio" },
      { name: "Autenticación", description: "Registro, inicio de sesión y sesión actual" },
      { name: "Colectivos", description: "Organizaciones y sus notificaciones a colaboradoras" },
      { name: "Proyectos", description: "Proyectos de los colectivos" },
      {
        name: "Personas colaboradoras",
        description: "Personas que ofrecen sus conocimientos, sus medios de contacto y su bandeja de notificaciones",
      },
      { name: "Perfiles", description: "Roles que necesita cada proyecto, con sus habilidades y compromiso esperado" },
      { name: "Hitos", description: "Logros y avance de cada proyecto" },
      { name: "Postulaciones", description: "Postularse a un perfil, mis postulaciones y desanotarse" },
      { name: "Habilidades", description: "Catálogo de habilidades de desarrollo" },
      { name: "Notificaciones", description: "Feed RSS de novedades y avisos de la plataforma" },
      { name: "Estadísticas", description: "Métricas globales y públicas de la plataforma" },
    ],
  },
  // swagger-jsdoc usa globs, que necesitan barras "/" aunque estemos en Windows
  apis: [path.join(carpetaDeDocs, "*.yaml").replaceAll("\\", "/")],
};

export const especificacion = swaggerJSDoc(opciones);

// Interfaz en /api-docs y especificación en crudo en /api-docs.json
export function montarSwagger(app) {
  app.get("/api-docs.json", (req, res) => res.json(especificacion));
  app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(especificacion));
}
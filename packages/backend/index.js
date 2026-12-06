import "dotenv/config";
import express from "express";
import cors from "cors";
import { errorHandler } from "./middleware/errorHandler.js";
import { MongoDBClient } from "./config/database.js";
import { montarSwagger } from "./config/swagger.js";
import { cargarUsuario } from "./middleware/autenticacion.js";
import { sanitizarEntradas } from "./middleware/sanitizacion.js";

import { crearColectivoRouter } from "./routes/Colectivo.routes.js";
import { crearProyectoRoutes } from "./routes/Proyecto.routes.js";
import { crearHitoRoutes } from "./routes/hito.routes.js";
import { crearPerfilRoutes } from "./routes/Perfil.routes.js";
import { crearPersonaColaboradoraRouter } from "./routes/personaColaboradora.routes.js";
import { crearHabilidadRouter } from "./routes/habilidad.routes.js";
import { crearAutenticacionRouter } from "./routes/Autenticacion.routes.js";
import { crearPostulacionesDePerfilRouter, crearPostulacionRouter } from "./routes/Postulacion.routes.js";
import { crearContactoRouter } from "./routes/Contacto.routes.js";
import { crearRssRouter } from "./routes/Rss.routes.js";
import { crearEstadisticasRouter } from "./routes/Estadisticas.routes.js";
import { crearTimelineRoutes } from "./routes/Timeline.routes.js";
import { iniciarCierreAutomatico } from "./jobs/CierreAutomatico.job.js";

import { ColectivoController } from "./controllers/Colectivo.controller.js";
import { PersonaColaboradoraController } from "./controllers/PersonaColaboradora.controller.js";
import { HabilidadController } from "./controllers/Habilidad.controller.js";
import { ProyectoController } from "./controllers/Proyecto.controller.js";
import { HitoController } from "./controllers/Hito.controller.js";
import { PerfilController } from "./controllers/Perfil.controller.js";
import { AutenticacionController } from "./controllers/Autenticacion.controller.js";
import { PostulacionController } from "./controllers/Postulacion.controller.js";
import { ContactoController } from "./controllers/Contacto.controller.js";
import { RssController } from "./controllers/Rss.controller.js";
import { EstadisticasController } from "./controllers/Estadisticas.controller.js";
import { TimelineController } from "./controllers/Timeline.controller.js";

import { ColectivoService } from "./services/Colectivo.service.js";
import { PersonaColaboradoraService } from "./services/PersonaColaboradora.service.js";
import { HabilidadService } from "./services/Habilidad.service.js";
import { ProyectoService } from "./services/Proyecto.service.js";
import { PerfilService } from "./services/Perfil.service.js";
import { NotificadorExterno } from "./services/notificaciones/NotificadorExterno.js";
import { NotificacionService } from "./services/Notificacion.service.js";
import { AutenticacionService } from "./services/Autenticacion.service.js";
import { PostulacionService } from "./services/Postulacion.service.js";
import { ContactoService } from "./services/Contacto.service.js";
import { RssService } from "./services/Rss.service.js";
import { EstadisticasService } from "./services/Estadisticas.service.js";
import { EstadisticasRepository } from "./repository/Estadisticas.repository.js";
import { TimelineService } from "./services/Timeline.service.js";
import { HasheadorDePasswords } from "./services/autenticacion/HasheadorDePasswords.js";
import { EmisorDeTokens } from "./services/autenticacion/EmisorDeTokens.js";

import { ColectivoRepository } from "./repository/Colectivo.repository.js";
import { PersonaColaboradoraRepository } from "./repository/PersonaColaboradora.repository.js";
import { HabilidadRepository } from "./repository/Habilidad.repository.js";
import { ProyectoRepository } from "./repository/Proyecto.repository.js";
import { PostulacionRepository } from "./repository/Postulacion.repository.js";
import { PerfilRepository } from "./repository/Perfil.repository.js";
import { NotificacionRepository } from "./repository/Notificacion.repository.js";
import { UsuarioRepository } from "./repository/Usuario.repository.js";

const app = express();
app.use(express.json());
app.use(sanitizarEntradas);

const origenesPermitidos = () => {
  const env = process.env.ALLOWED_ORIGINS?.trim();
  if (!env || env === "*") {
    return true;
  }
  return env.split(",").map((o) => o.trim());
};

app.use(
  cors({
    origin: origenesPermitidos(),
  }),
);

app.get("/", (req, res) => {
  res.redirect("/api-docs");
});

app.get("/hello", (req, res) => {
  res.json({ message: "hello world" });
});

app.get("/health", (req, res) => {
  res.status(200).json({ status: "ok", uptime: process.uptime() });
});

// Documentación de la API en /api-docs
montarSwagger(app);

// Repository
const colectivoRepository = new ColectivoRepository();
const personaColaboradoraRepository = new PersonaColaboradoraRepository();
const habilidadRepository = new HabilidadRepository();
const proyectoRepository = new ProyectoRepository();
const perfilRepository = new PerfilRepository();
const postulacionRepository = new PostulacionRepository();
const notificacionRepository = new NotificacionRepository();
const notificadorExterno = new NotificadorExterno();
const usuarioRepository = new UsuarioRepository();

// Services
const colectivoService = new ColectivoService(colectivoRepository, {
  proyectoRepository,
  personaColaboradoraRepository,
  perfilRepository
});
const personaColaboradoraService = new PersonaColaboradoraService(
  personaColaboradoraRepository,
  habilidadRepository
);
const habilidadService = new HabilidadService(habilidadRepository);
const proyectoService = new ProyectoService(
  proyectoRepository,
  colectivoRepository,
  personaColaboradoraRepository,
  perfilRepository,
  postulacionRepository,
);
const postulacionService = new PostulacionService(
  postulacionRepository,
  perfilRepository,
  proyectoRepository,
  personaColaboradoraRepository,
);
const contactoService = new ContactoService(personaColaboradoraRepository, postulacionRepository);
const rssService = new RssService({ colectivoRepository, proyectoRepository });
const estadisticasService = new EstadisticasService(new EstadisticasRepository());
const timelineService = new TimelineService({ colectivoRepository, proyectoRepository, postulacionRepository });
const perfilService = new PerfilService(perfilRepository, proyectoRepository, habilidadRepository, postulacionRepository);
const notificacionService = new NotificacionService({
  notificacionRepository,
  colectivoRepository,
  personaColaboradoraRepository,
  perfilRepository,
  proyectoRepository,
  notificadorExterno,
});

const autenticacionService = new AutenticacionService({
  usuarioRepository,
  personaColaboradoraService,
  personaColaboradoraRepository,
  colectivoService,
  colectivoRepository,
  hasheador: new HasheadorDePasswords(),
  emisorDeTokens: new EmisorDeTokens({
    secreto: process.env.JWT_SECRET,
    expiraEn: process.env.JWT_EXPIRES_IN || "8h",
  }),
});

// Controllers
const colectivoController = new ColectivoController(colectivoService, notificacionService);
const personaColaboradoraController = new PersonaColaboradoraController(personaColaboradoraService, notificacionService);
const habilidadController = new HabilidadController(habilidadService);
const proyectoController = new ProyectoController(proyectoService);
const hitoController = new HitoController(proyectoService);
const perfilController = new PerfilController(perfilService);
const autenticacionController = new AutenticacionController(autenticacionService);
const postulacionController = new PostulacionController(postulacionService);
const contactoController = new ContactoController(contactoService);
const rssController = new RssController(rssService);
const estadisticasController = new EstadisticasController(estadisticasService);
const timelineController = new TimelineController(timelineService);

// Sesión: si el pedido trae un token válido, deja en req.usuario quién opera
app.use(cargarUsuario(autenticacionService));

// Routes
app.use("/auth", crearAutenticacionRouter(autenticacionController));
app.use("/colectivos", crearColectivoRouter(colectivoController));
app.use("/colectivos/:colectivoId/linea-de-tiempo", crearTimelineRoutes(timelineController));
app.use("/personas-colaboradoras", crearPersonaColaboradoraRouter(personaColaboradoraController));
app.use("/personas-colaboradoras/:id/contacto", crearContactoRouter(contactoController));
app.use("/habilidades", crearHabilidadRouter(habilidadController));
app.use("/proyectos", crearProyectoRoutes(proyectoController));
app.use("/proyectos/:proyectoId/hitos", crearHitoRoutes(hitoController));
app.use("/proyectos/:proyectoId/perfiles", crearPerfilRoutes(perfilController));
app.use("/proyectos/:proyectoId/perfiles/:perfilId/postulaciones", crearPostulacionesDePerfilRouter(postulacionController));
app.use("/postulaciones", crearPostulacionRouter(postulacionController));
app.use("/rss", crearRssRouter(rssController));
app.use("/estadisticas", crearEstadisticasRouter(estadisticasController));

// Manejo de Errores
app.use(errorHandler);

await MongoDBClient.connect();

// Cierre automático de proyectos con fecha de cierre programada. CIERRE_AUTOMATICO_INTERVALO_MS permite acortar el intervalo (por defecto 1 minuto)
iniciarCierreAutomatico(proyectoService, { intervaloMs: Number(process.env.CIERRE_AUTOMATICO_INTERVALO_MS) || undefined });

const PORT = process.env.SERVER_PORT || process.env.PORT || 8000;
app.listen(PORT, () => {
  console.log(`Backend escuchando en puerto ${PORT}`);
});
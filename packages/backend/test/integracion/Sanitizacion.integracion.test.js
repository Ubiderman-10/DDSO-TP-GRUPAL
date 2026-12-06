import express from "express";
import request from "supertest";
import { sanitizarEntradas } from "../../middleware/sanitizacion.js";
import { errorHandler } from "../../middleware/errorHandler.js";

describe("Integración: Middleware de Sanitización", () => {
  let app;
  let recibido;

  beforeEach(() => {
    recibido = null;
    app = express();
    app.use(express.json());
    app.use(sanitizarEntradas);

    app.post("/test-sanitizacion", (req, res) => {
      recibido = req.body;
      res.status(200).json({ resultado: req.body });
    });

    app.use(errorHandler);
  });

  it("elimina etiquetas <script> e <iframe> de campos textuales enviados por HTTP", async () => {
    const payloadMalicioso = {
      titulo: "Proyecto Comunitario <script>alert('xss')</script>",
      descripcion: 'Detalle con <iframe src="http://evil.com/phishing"></iframe> y texto seguro',
      autor: "Juan Pérez",
    };

    const respuesta = await request(app)
      .post("/test-sanitizacion")
      .send(payloadMalicioso)
      .expect(200);

    expect(respuesta.body.resultado.titulo).toBe("Proyecto Comunitario");
    expect(respuesta.body.resultado.descripcion).toBe("Detalle con  y texto seguro");
    expect(respuesta.body.resultado.autor).toBe("Juan Pérez");

    expect(recibido.titulo).not.toContain("<script>");
    expect(recibido.descripcion).not.toContain("<iframe");
  });

  it("elimina manejadores de eventos y javascript: en atributos anidados", async () => {
    const payload = {
      perfil: {
        presentacion: 'Hola <img src="x" onerror="evilCode()"> mundo',
        enlace: '<a href="javascript:doBadThings()">Ver perfil</a>',
      },
    };

    const respuesta = await request(app)
      .post("/test-sanitizacion")
      .send(payload)
      .expect(200);

    expect(respuesta.body.resultado.perfil.presentacion).toBe('Hola <img src="x"> mundo');
    expect(respuesta.body.resultado.perfil.enlace).toBe('<a>Ver perfil</a>');
  });

  it("preserva caracteres matemáticos, símbolos y texto normal", async () => {
    const payload = {
      requisitos: "Experiencia > 2 años & conocimientos de C++ / Python (1 < 3)",
    };

    const respuesta = await request(app)
      .post("/test-sanitizacion")
      .send(payload)
      .expect(200);

    expect(respuesta.body.resultado.requisitos).toBe("Experiencia > 2 años & conocimientos de C++ / Python (1 < 3)");
  });
});

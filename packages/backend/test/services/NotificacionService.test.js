import { jest } from "@jest/globals";
import { NotificacionService } from "../../services/Notificacion.service.js";
import { Colectivo } from "../../domain/Colectivo.js";
import { TipoDeColectivo } from "../../domain/TipoDeColectivo.js";
import { NotFoundError } from "../../errors/NotFoundError.js";
import { ValidationError } from "../../errors/ValidationError.js";
import { ForbiddenError } from "../../errors/ForbiddenError.js";

describe("NotificacionService", () => {
  let colectivoMock;
  let personaMock;
  let colectivoRepository;
  let personaColaboradoraRepository;
  let perfilRepository;
  let notificacionRepository;
  let notificadorExterno;
  let proyectoRepository;
  let service;

  const datosContacto = {
    colectivoId: "col-1",
    personaColaboradoraIds: ["pers-1"],
    perfilId: "perf-1",
    contenido: "Hola Ana, queremos invitarte a participar",
  };

  // El proyecto del perfil es del colectivo col-1
  const validarDueño = (colectivoId) => {
    if (colectivoId !== "col-1") throw new ForbiddenError("Solo el colectivo dueño del proyecto puede realizar esta acción");
  };

  beforeEach(() => {
    colectivoMock = new Colectivo({
      id: "col-1",
      nombre: "Colectivo Semillas",
      descripcion: "Huertas",
      tipo: new TipoDeColectivo({ nombre: "ONG" }),
    });

    personaMock = {
      id: "pers-1",
      nombre: "Ana",
      aceptaMensajeriaInterna: true,
      mediosDeContacto: [{ tipo: "Email", valor: "ana@semillas.org" }],
      recibirNotificacion: jest.fn(),
    };

    colectivoRepository = {
      buscarColectivoPorId: jest.fn().mockResolvedValue(colectivoMock),
      guardarColectivo: jest.fn(),
    };

    personaColaboradoraRepository = {
      buscarPersonaPorId: jest.fn().mockResolvedValue(personaMock),
      guardarPersona: jest.fn(),
    };

    // Simula un perfil leído de la base: trae más datos que el id y el nombre
    perfilRepository = {
      buscarPerfilPorId: jest.fn(async (id) =>
        id === "perf-1" ? { id: "perf-1", nombre: "Tester", cantidadHoras: 5, proyecto: "proy-1" } : null,
      ),
    };

    notificacionRepository = {
      guardarNotificacion: jest.fn(async (notificacion) => notificacion),
      buscarNotificacionesPorColectivo: jest.fn().mockResolvedValue([]),
      buscarNotificacionesPorColectivoPaginado: jest.fn().mockResolvedValue({
        items: [],
        total: 0,
        page: 1,
        pageSize: 10,
        totalPages: 0,
      }),
      buscarNotificacionesPorPersona: jest.fn().mockResolvedValue([]),
    };

    notificadorExterno = {
      despachar: jest.fn().mockResolvedValue({}),
    };

    proyectoRepository = {
      buscarProyectoPorId: jest.fn(async (id) =>
        (id === "proy-1" ? { id: "proy-1", titulo: "Mapa de comedores comunitarios", validarQueEsDelColectivo: validarDueño } : null)),
    };

    service = new NotificacionService({
      notificacionRepository,
      colectivoRepository,
      personaColaboradoraRepository,
      perfilRepository,
      proyectoRepository,
      notificadorExterno,
    });
  });

  it("falla al instanciar el servicio si falta algún repositorio", () => {
    expect(() => new NotificacionService()).toThrow("NotificacionService requiere los repositorios");
    expect(
      () => new NotificacionService({ notificacionRepository, colectivoRepository, personaColaboradoraRepository, perfilRepository }),
    ).toThrow("NotificacionService requiere los repositorios");
  });

  describe("contactarColaboradoras", () => {
    // El resultado de una sola destinataria: devuelve su notificación (o falla el test si no se envió)
    const contactarUna = async (cambios = {}) => {
      const { resultados } = await service.contactarColaboradoras({ ...datosContacto, ...cambios });
      expect(resultados[0].enviado).toBe(true);
      return resultados[0].notificacion;
    };

    it("envía una notificación interna, la persiste e informa el resultado", async () => {
      const resultado = await service.contactarColaboradoras(datosContacto);

      expect(resultado.enviados).toBe(1);
      expect(resultado.resultados).toHaveLength(1);
      const [{ personaColaboradoraId, enviado, notificacion }] = resultado.resultados;
      expect({ personaColaboradoraId, enviado }).toEqual({ personaColaboradoraId: "pers-1", enviado: true });
      expect(notificacion.contenido).toBe("Hola Ana, queremos invitarte a participar");
      expect(personaMock.recibirNotificacion).toHaveBeenCalledWith(notificacion);
      expect(notificacionRepository.guardarNotificacion).toHaveBeenCalledTimes(1);
    });

    it("busca el perfil por id y guarda en la notificación solo una copia { id, nombre }", async () => {
      const notificacion = await contactarUna();

      expect(perfilRepository.buscarPerfilPorId).toHaveBeenCalledWith("perf-1");
      expect(notificacion.perfil).toEqual({ id: "perf-1", nombre: "Tester" });
    });

    it("guarda también una copia { id, titulo } del proyecto del perfil, para mostrarlo en la bandeja", async () => {
      const notificacion = await contactarUna();

      expect(notificacion.proyecto).toEqual({ id: "proy-1", titulo: "Mapa de comedores comunitarios" });
      expect(notificacion.toJSON()).toMatchObject({ proyectoId: "proy-1", proyectoTitulo: "Mapa de comedores comunitarios" });
    });

    it("guarda solo la notificación: el colectivo y la persona no se vuelven a guardar", async () => {
      await contactarUna();

      expect(colectivoRepository.guardarColectivo).not.toHaveBeenCalled();
      expect(personaColaboradoraRepository.guardarPersona).not.toHaveBeenCalled();
    });

    it("escribe a varias personas: la que no acepta mensajería queda afuera sin frenar a las demás", async () => {
      const personas = {
        "pers-1": personaMock,
        "pers-2": { ...personaMock, id: "pers-2", aceptaMensajeriaInterna: false },
        "pers-3": { ...personaMock, id: "pers-3", recibirNotificacion: jest.fn() },
      };
      personaColaboradoraRepository.buscarPersonaPorId.mockImplementation(async (id) => personas[id] ?? null);

      const resultado = await service.contactarColaboradoras({ ...datosContacto, personaColaboradoraIds: ["pers-1", "pers-2", "pers-3", "no-existe"] });

      expect(resultado.enviados).toBe(2);
      expect(resultado.resultados.map(({ personaColaboradoraId, enviado, motivo }) => ({ personaColaboradoraId, enviado, motivo }))).toEqual([
        { personaColaboradoraId: "pers-1", enviado: true, motivo: undefined },
        { personaColaboradoraId: "pers-2", enviado: false, motivo: "La persona colaboradora no acepta mensajería interna" },
        { personaColaboradoraId: "pers-3", enviado: true, motivo: undefined },
        { personaColaboradoraId: "no-existe", enviado: false, motivo: "Persona colaboradora con id no-existe no encontrada" },
      ]);
      expect(notificacionRepository.guardarNotificacion).toHaveBeenCalledTimes(2);
    });

    it("no le escribe dos veces a la misma persona si viene repetida", async () => {
      const resultado = await service.contactarColaboradoras({ ...datosContacto, personaColaboradoraIds: ["pers-1", "pers-1"] });

      expect(resultado.resultados).toHaveLength(1);
      expect(notificacionRepository.guardarNotificacion).toHaveBeenCalledTimes(1);
    });

    it("lanza ForbiddenError y no envía nada si el perfil es de un proyecto de otro colectivo", async () => {
      colectivoRepository.buscarColectivoPorId.mockResolvedValue(colectivoMock);

      await expect(service.contactarColaboradoras({ ...datosContacto, colectivoId: "col-ajeno" })).rejects.toThrow(ForbiddenError);

      expect(notificacionRepository.guardarNotificacion).not.toHaveBeenCalled();
    });

    it("lanza NotFoundError si el proyecto del perfil ya no existe", async () => {
      proyectoRepository.buscarProyectoPorId.mockResolvedValue(null);

      await expect(service.contactarColaboradoras(datosContacto)).rejects.toThrow(NotFoundError);
    });

    it.each([
      ["sin destinatarias", { personaColaboradoraIds: [] }],
      ["con destinatarias que no son una lista", { personaColaboradoraIds: "pers-1" }],
      ["con un id que no es texto", { personaColaboradoraIds: [{ $ne: null }] }],
      ["con un mensaje demasiado largo", { contenido: "a".repeat(2001) }],
      ["sin perfil", { perfilId: undefined }],
    ])("lanza ValidationError %s", async (_caso, cambios) => {
      await expect(service.contactarColaboradoras({ ...datosContacto, ...cambios })).rejects.toThrow(ValidationError);

      expect(notificacionRepository.guardarNotificacion).not.toHaveBeenCalled();
    });

    it("replica siempre por los medios externos de la persona", async () => {
      const notificacion = await contactarUna();

      expect(notificacion.mediosExternosUtilizados).toHaveLength(1);
      expect(notificadorExterno.despachar).toHaveBeenCalledTimes(1);
      expect(notificadorExterno.despachar).toHaveBeenCalledWith(
        expect.objectContaining({
          medioDeContacto: expect.objectContaining({ valor: "ana@semillas.org" }),
          emisorNombre: "Colectivo Semillas",
        }),
      );
    });

    it("registra solo los medios que se enviaron y sigue adelante si uno falla", async () => {
      personaMock.mediosDeContacto = [
        { tipo: "Email", valor: "ana@semillas.org" },
        { tipo: "SMS", valor: "1155550202" },
        { tipo: "WhatsApp", valor: "+5491155550101" },
      ];
      notificadorExterno.despachar
        .mockResolvedValueOnce({})
        .mockRejectedValueOnce(new Error("sin saldo"))
        .mockResolvedValueOnce({});
      const warn = jest.spyOn(console, "warn").mockImplementation(() => {});

      const notificacion = await contactarUna();
      warn.mockRestore();

      expect(notificadorExterno.despachar).toHaveBeenCalledTimes(3);
      expect(notificacion.mediosExternosUtilizados.map((medio) => medio.tipo)).toEqual(["Email", "WhatsApp"]);
      expect(notificacionRepository.guardarNotificacion).toHaveBeenCalledTimes(1);
    });

    it("guarda la notificación igual, sin medios externos, si la persona no tiene ninguno", async () => {
      personaMock.mediosDeContacto = [];

      const notificacion = await contactarUna();

      expect(notificadorExterno.despachar).not.toHaveBeenCalled();
      expect(notificacion.mediosExternosUtilizados).toEqual([]);
      expect(notificacionRepository.guardarNotificacion).toHaveBeenCalledTimes(1);
    });

    it("guarda solo la notificación interna si no hay notificador externo configurado", async () => {
      const serviceSinExterno = new NotificacionService({
        notificacionRepository,
        colectivoRepository,
        personaColaboradoraRepository,
        perfilRepository,
        proyectoRepository,
      });

      const { resultados: [{ notificacion }] } = await serviceSinExterno.contactarColaboradoras(datosContacto);

      expect(notificacion.mediosExternosUtilizados).toEqual([]);
      expect(notificacionRepository.guardarNotificacion).toHaveBeenCalledTimes(1);
    });

    it("si la única destinataria no acepta mensajería, no se envía nada e informa el motivo", async () => {
      personaMock.aceptaMensajeriaInterna = false;

      const resultado = await service.contactarColaboradoras(datosContacto);

      expect(resultado.enviados).toBe(0);
      expect(resultado.resultados[0]).toEqual({ personaColaboradoraId: "pers-1", enviado: false, motivo: "La persona colaboradora no acepta mensajería interna" });
      expect(notificadorExterno.despachar).not.toHaveBeenCalled();
      expect(notificacionRepository.guardarNotificacion).not.toHaveBeenCalled();
    });

    it("lanza ValidationError si falta el contenido", async () => {
      await expect(
        service.contactarColaboradoras({ ...datosContacto, contenido: "   " }),
      ).rejects.toThrow(ValidationError);

      expect(notificacionRepository.guardarNotificacion).not.toHaveBeenCalled();
    });

    it("lanza NotFoundError y no guarda nada si el perfil no existe", async () => {
      await expect(
        service.contactarColaboradoras({ ...datosContacto, perfilId: "perfil-inexistente" }),
      ).rejects.toThrow(NotFoundError);

      expect(notificacionRepository.guardarNotificacion).not.toHaveBeenCalled();
      expect(personaMock.recibirNotificacion).not.toHaveBeenCalled();
    });

    it("lanza NotFoundError si el colectivo no existe", async () => {
      colectivoRepository.buscarColectivoPorId.mockResolvedValue(null);

      await expect(
        service.contactarColaboradoras({ ...datosContacto, colectivoId: "no-existe" }),
      ).rejects.toThrow(NotFoundError);

      expect(notificacionRepository.guardarNotificacion).not.toHaveBeenCalled();
    });
  });

  describe("obtenerNotificacionesDeColectivo", () => {
    it("retorna las notificaciones enviadas de un colectivo", async () => {
      notificacionRepository.buscarNotificacionesPorColectivo.mockResolvedValue([
        { id: "notif-1", contenido: "Aviso" },
      ]);

      const lista = await service.obtenerNotificacionesDeColectivo("col-1");

      expect(lista).toHaveLength(1);
      expect(lista[0].contenido).toBe("Aviso");
    });

    it("retorna las notificaciones enviadas paginadas si se solicitan page o pageSize", async () => {
      notificacionRepository.buscarNotificacionesPorColectivoPaginado.mockResolvedValue({
        items: [{ id: "notif-1", contenido: "Aviso" }],
        total: 1,
        page: 2,
        pageSize: 5,
        totalPages: 1,
      });

      const resultado = await service.obtenerNotificacionesDeColectivo("col-1", { page: 2, pageSize: 5 });

      expect(resultado.page).toBe(2);
      expect(resultado.items).toHaveLength(1);
      expect(notificacionRepository.buscarNotificacionesPorColectivoPaginado).toHaveBeenCalledWith({
        colectivoId: "col-1",
        page: 2,
        pageSize: 5,
      });
    });

    it("lanza NotFoundError si el colectivo no existe", async () => {
      colectivoRepository.buscarColectivoPorId.mockResolvedValue(null);

      await expect(service.obtenerNotificacionesDeColectivo("no-existe")).rejects.toThrow(NotFoundError);
    });
  });

  describe("obtenerNotificacionesDePersona", () => {
    it("retorna las notificaciones recibidas por la persona", async () => {
      notificacionRepository.buscarNotificacionesPorPersona.mockResolvedValue([
        { id: "notif-1", contenido: "Aviso" },
      ]);

      const lista = await service.obtenerNotificacionesDePersona("pers-1");

      expect(notificacionRepository.buscarNotificacionesPorPersona).toHaveBeenCalledWith("pers-1");
      expect(lista).toHaveLength(1);
    });

    it("lanza NotFoundError si la persona no existe", async () => {
      personaColaboradoraRepository.buscarPersonaPorId.mockResolvedValue(null);

      await expect(service.obtenerNotificacionesDePersona("no-existe")).rejects.toThrow(
        "Persona colaboradora no encontrada",
      );
      expect(notificacionRepository.buscarNotificacionesPorPersona).not.toHaveBeenCalled();
    });
  });
});
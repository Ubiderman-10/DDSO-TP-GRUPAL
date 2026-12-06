import { jest } from "@jest/globals";
import { ColectivoService } from "../../services/Colectivo.service.js";
import { Colectivo } from "../../domain/Colectivo.js";
import { TipoDeColectivo } from "../../domain/TipoDeColectivo.js";
import { Pais } from "../../domain/Pais.js";
import { Provincia } from "../../domain/Provincia.js";
import { NotFoundError } from "../../errors/NotFoundError.js";
import { ValidationError } from "../../errors/ValidationError.js";
import { ForbiddenError } from "../../errors/ForbiddenError.js";
import { Habilidad } from "../../domain/Habilidad.js";
import { PersonaColaboradora } from "../../domain/PersonaColaboradora.js";
import { MedioDeContacto, TipoMedioContacto } from "../../domain/MedioDeContacto.js";
import { Perfil, UnidadCompromiso, ModalidadColaboracion } from "../../domain/Perfil.js";
import { Proyecto } from "../../domain/Proyecto.js";

describe("ColectivoService", () => {
  let repository;
  let service;

  beforeEach(() => {
    repository = {
      guardarColectivo: jest.fn(async (colectivo) => {
        colectivo.id ??= "665f1c2e8f1b2c0012345678";
        return colectivo;
      }),
      buscarColectivoPorId: jest.fn(),
      buscarTodosLosColectivos: jest.fn(),
      buscarColectivosPaginado: jest.fn(),
    };
    service = new ColectivoService(repository);
  });

  const datosBase = {
    nombre: "Asamblea de Vecinos por el Parque",
    descripcion: "Cuidado y preservación del parque público",
    tipo: "Asamblea",
    pais: "Argentina",
    provincia: "CABA",
    ciudad: "Caballito",
  };

  it("falla al instanciar el servicio si no se le inyecta el repositorio", () => {
    expect(() => new ColectivoService()).toThrow(
      "ColectivoRepository es requerido",
    );
  });

  describe("crearColectivo", () => {
    it("crea y persiste una entidad Colectivo en el repositorio", async () => {
      const colectivo = await service.crearColectivo(datosBase);

      expect(repository.guardarColectivo).toHaveBeenCalledTimes(1);
      expect(colectivo).toBeInstanceOf(Colectivo);
      expect(colectivo.nombre).toBe("Asamblea de Vecinos por el Parque");
      expect(colectivo.tipo).toBeInstanceOf(TipoDeColectivo);
      expect(colectivo.tipo.nombre).toBe("Asamblea");
      expect(colectivo.pais).toBeInstanceOf(Pais);
      expect(colectivo.provincia).toBeInstanceOf(Provincia);
    });

    it("permite crear un colectivo sin ubicación opcional", async () => {
      const colectivo = await service.crearColectivo({
        nombre: "Fundación Educar",
        descripcion: "Apoyo escolar",
        tipo: "Fundación",
      });

      expect(colectivo.nombre).toBe("Fundación Educar");
      expect(colectivo.tipo.nombre).toBe("Fundación");
      expect(colectivo.pais).toBeNull();
    });

    it("lanza ValidationError si falta el nombre", async () => {
      await expect(
        service.crearColectivo({
          nombre: "",
          descripcion: "Descripción",
          tipo: "ONG",
        }),
      ).rejects.toThrow(ValidationError);
    });

    it("lanza ValidationError si falta la descripción", async () => {
      await expect(
        service.crearColectivo({
          nombre: "Nombre",
          descripcion: "   ",
          tipo: "ONG",
        }),
      ).rejects.toThrow(ValidationError);
    });

    it("lanza ValidationError si falta el tipo", async () => {
      await expect(
        service.crearColectivo({
          nombre: "Nombre",
          descripcion: "Descripción",
        }),
      ).rejects.toThrow(ValidationError);
    });
  });

  describe("obtenerColectivoPorId", () => {
    it("retorna el colectivo cuando existe", async () => {
      const existente = new Colectivo({
        id: "665f1c2e8f1b2c0012345678",
        nombre: "Asamblea",
        descripcion: "Desc",
        tipo: new TipoDeColectivo({ nombre: "Asamblea" }),
      });
      repository.buscarColectivoPorId.mockResolvedValue(existente);

      const resultado = await service.obtenerColectivoPorId("665f1c2e8f1b2c0012345678");

      expect(repository.buscarColectivoPorId).toHaveBeenCalledWith("665f1c2e8f1b2c0012345678");
      expect(resultado).toBe(existente);
    });

    it("lanza NotFoundError si el colectivo no existe", async () => {
      repository.buscarColectivoPorId.mockResolvedValue(null);

      await expect(
        service.obtenerColectivoPorId("inexistente"),
      ).rejects.toThrow(NotFoundError);
    });
  });

  describe("listarColectivos", () => {
    it("devuelve todos los colectivos sin paginación", async () => {
      repository.buscarTodosLosColectivos.mockResolvedValue([
        new Colectivo({
          nombre: "ONG 1",
          descripcion: "Desc 1",
          tipo: new TipoDeColectivo({ nombre: "ONG" }),
        }),
      ]);

      const resultado = await service.listarColectivos();

      expect(repository.buscarTodosLosColectivos).toHaveBeenCalledTimes(1);
      expect(resultado).toHaveLength(1);
    });

    it("llama a buscarColectivosPaginado cuando se especifican page y pageSize", async () => {
      const resultadoMock = {
        items: [],
        total: 0,
        page: 1,
        pageSize: 10,
        totalPages: 0,
      };
      repository.buscarColectivosPaginado.mockResolvedValue(resultadoMock);

      const resultado = await service.listarColectivos({ page: 1, pageSize: 10 });

      expect(repository.buscarColectivosPaginado).toHaveBeenCalledWith({
        page: 1,
        pageSize: 10,
      });
      expect(resultado).toBe(resultadoMock);
    });
  });

  describe("agregarProyectoAColectivo", () => {
    it("vincula un proyecto al colectivo existente", async () => {
      const colectivo = new Colectivo({
        id: "col-1",
        nombre: "ONG Techo",
        descripcion: "Viviendas",
        tipo: new TipoDeColectivo({ nombre: "ONG" }),
      });
      repository.buscarColectivoPorId.mockResolvedValue(colectivo);

      const proyecto = { id: "proy-1", titulo: "Viviendas de emergencia" };
      await service.agregarProyectoAColectivo("col-1", proyecto);

      expect(colectivo.proyectos).toContainEqual(proyecto);
      expect(repository.guardarColectivo).toHaveBeenCalledWith(colectivo);
    });

    it("lanza NotFoundError si el colectivo no existe", async () => {
      repository.buscarColectivoPorId.mockResolvedValue(null);

      await expect(
        service.agregarProyectoAColectivo("inexistente", { id: "1" }),
      ).rejects.toThrow(NotFoundError);
    });
  });

  describe("buscarColaboradoresParaPerfil", () => {
    let perfil;
    let proyecto;
    let personas;
    let proyectoRepository;
    let perfilRepository;
    let personaColaboradoraRepository;
    let serviceConRepos;

    const habilidad = (codigo, titulo) => Object.assign(new Habilidad({ codigo, titulo }), { id: `hab-${codigo}` });
    const pandas = habilidad("pandas", "Conocimientos de Pandas");
    const estadistica = habilidad("estadistica", "Estadística descriptiva");
    const visualizacion = habilidad("visualizacion", "Visualización de datos");

    const crearPersona = (id, nombreFantasia, habilidades, { aceptaMensajeriaInterna = true } = {}) =>
      Object.assign(
        new PersonaColaboradora({
          nombreFantasia,
          habilidades,
          aceptaMensajeriaInterna,
          mediosDeContacto: [new MedioDeContacto({ tipo: TipoMedioContacto.EMAIL, valor: `${id}@demo.org` })],
        }),
        { id },
      );

    // Es el flujo 3 de la demo: Analista de Datos pide Pandas y Estadística, Visualización es opcional
    beforeEach(() => {
      proyecto = new Proyecto({ titulo: "Mapa de comedores", descripcion: "Mapa", colectivo: { id: "col-dueño" } });
      proyecto.id = "proy-1";
      perfil = new Perfil({
        nombre: "Analista de Datos",
        descripcion: "Análisis de la demanda",
        unidadCompromiso: UnidadCompromiso.HORAS_MENSUALES,
        cantidadHoras: 15,
        modalidadesColaboracion: [ModalidadColaboracion.CON_INCENTIVO_ECONOMICO],
        habilidadesRequeridas: [pandas, estadistica],
        habilidadesOpcionales: [visualizacion],
        proyecto,
      });
      perfil.id = "perf-1";

      personas = [
        crearPersona("tero", "Tero", [pandas], { aceptaMensajeriaInterna: false }),
        crearPersona("calden", "Calden", [pandas, estadistica]),
        crearPersona("zorzal", "Zorzal", [visualizacion]),
        crearPersona("yacare", "Yacaré", [pandas, estadistica, visualizacion]),
      ];

      proyectoRepository = { buscarProyectoPorId: jest.fn(async (id) => (id === proyecto.id ? proyecto : null)) };
      perfilRepository = { buscarPerfilDeProyecto: jest.fn(async () => perfil) };
      // Simula la consulta de Mongo ($in): personas con alguna de las habilidades pedidas
      personaColaboradoraRepository = {
        buscarPersonasConAlgunaHabilidad: jest.fn(async (ids) => personas.filter((p) => p.habilidades.some((h) => ids.includes(h.id)))),
      };

      serviceConRepos = new ColectivoService(repository, { proyectoRepository, perfilRepository, personaColaboradoraRepository });
    });

    const buscar = (cambios = {}) =>
      serviceConRepos.buscarColaboradoresParaPerfil({ proyectoId: "proy-1", perfilId: "perf-1", colectivoId: "col-dueño", ...cambios });

    it("trae a quienes tienen alguna requerida: primero TOTAL con opcionales, después TOTAL y por último PARCIAL", async () => {
      const resultados = await buscar();

      expect(personaColaboradoraRepository.buscarPersonasConAlgunaHabilidad).toHaveBeenCalledWith(["hab-pandas", "hab-estadistica"]);
      expect(resultados.map((p) => [p.nombreFantasia, p.coincidencia])).toEqual([
        ["Yacaré", "TOTAL"],
        ["Calden", "TOTAL"],
        ["Tero", "PARCIAL"],
      ]);
    });

    it("informa las requeridas que le faltan a cada persona y si acepta mensajería", async () => {
      const resultados = await buscar();
      const tero = resultados.find((p) => p.id === "tero");

      expect(tero.habilidadesFaltantes).toEqual([{ codigo: "estadistica", titulo: "Estadística descriptiva" }]);
      expect(tero.aceptaMensajeriaInterna).toBe(false);
      expect(resultados.find((p) => p.id === "yacare").habilidadesFaltantes).toEqual([]);
    });

    it("no expone los medios de contacto de las personas encontradas", async () => {
      const resultados = await buscar();

      expect(resultados.every((p) => p.mediosDeContacto === undefined)).toBe(true);
    });

    it("pagina el resultado si se pide", async () => {
      const pagina = await buscar({ page: 2, pageSize: 2 });

      expect(pagina).toMatchObject({ total: 3, page: 2, pageSize: 2, totalPages: 2 });
      expect(pagina.items.map((p) => p.id)).toEqual(["tero"]);
    });

    it("lanza ForbiddenError si el proyecto no es del colectivo que opera", async () => {
      await expect(buscar({ colectivoId: "otro-colectivo" })).rejects.toThrow(ForbiddenError);

      expect(personaColaboradoraRepository.buscarPersonasConAlgunaHabilidad).not.toHaveBeenCalled();
    });

    it("lanza NotFoundError si el proyecto no existe", async () => {
      await expect(buscar({ proyectoId: "proy-fantasma" })).rejects.toThrow(NotFoundError);
    });

    it("lanza NotFoundError si el perfil no existe en ese proyecto", async () => {
      perfilRepository.buscarPerfilDeProyecto.mockResolvedValue(null);

      await expect(buscar()).rejects.toThrow(NotFoundError);

      expect(personaColaboradoraRepository.buscarPersonasConAlgunaHabilidad).not.toHaveBeenCalled();
    });
  });

  describe("actualizarColectivo", () => {
    it("actualiza los datos permitidos del colectivo y guarda", async () => {
      const colectivo = new Colectivo({
        nombre: "Nombre Original",
        descripcion: "Desc Original",
        tipo: new TipoDeColectivo({ nombre: "Asamblea" }),
      });
      colectivo.id = "col-123";
      repository.buscarColectivoPorId.mockResolvedValue(colectivo);
      repository.guardarColectivo.mockImplementation(async (c) => c);

      const actualizado = await service.actualizarColectivo("col-123", {
        nombre: "Nuevo Nombre",
        descripcion: "Nueva Descripcion",
        tipo: "ONG",
        pais: "Argentina",
        provincia: "CABA",
        ciudad: "Palermo",
      });

      expect(actualizado.nombre).toBe("Nuevo Nombre");
      expect(actualizado.descripcion).toBe("Nueva Descripcion");
      expect(actualizado.tipo.nombre).toBe("ONG");
      expect(actualizado.pais.nombre).toBe("Argentina");
      expect(actualizado.provincia.nombre).toBe("CABA");
      expect(actualizado.ciudad).toBe("Palermo");
      expect(repository.guardarColectivo).toHaveBeenCalledWith(colectivo);
    });

    it("lanza NotFoundError si el colectivo no existe", async () => {
      repository.buscarColectivoPorId.mockResolvedValue(null);

      await expect(
        service.actualizarColectivo("inexistente", { nombre: "Nuevo" }),
      ).rejects.toThrow(NotFoundError);
    });

    it("lanza ValidationError si los datos son inválidos", async () => {
      const colectivo = new Colectivo({
        nombre: "Nombre",
        descripcion: "Desc",
        tipo: new TipoDeColectivo({ nombre: "Asamblea" }),
      });
      repository.buscarColectivoPorId.mockResolvedValue(colectivo);

      await expect(
        service.actualizarColectivo("col-123", { nombre: "   " }),
      ).rejects.toThrow(ValidationError);
    });
  });
});

import { Colectivo } from "../../domain/Colectivo.js";
import { TipoDeColectivo } from "../../domain/TipoDeColectivo.js";
import { Pais } from "../../domain/Pais.js";
import { Provincia } from "../../domain/Provincia.js";
import { ValidationError } from "../../errors/ValidationError.js";

describe("Dominio: Colectivo y Value Objects", () => {
  describe("TipoDeColectivo", () => {
    it("permite crear un tipo válido con nombre exacto", () => {
      const tipo = new TipoDeColectivo({ nombre: "ONG" });
      expect(tipo.nombre).toBe("ONG");
    });

    it("normaliza nombres válidos sin importar mayúsculas, minúsculas o espacios", () => {
      const tipoFundacion = new TipoDeColectivo({ nombre: "   fundación  " });
      expect(tipoFundacion.nombre).toBe("Fundación");

      const tipoAsociacion = new TipoDeColectivo({ nombre: "asociacion barrial" });
      expect(tipoAsociacion.nombre).toBe("Asociación barrial");

      const tipoAsamblea = new TipoDeColectivo({ nombre: "ASAMBLEA" });
      expect(tipoAsamblea.nombre).toBe("Asamblea");
    });

    it("lanza error si el nombre está vacío o no es un string", () => {
      expect(() => new TipoDeColectivo({ nombre: "" })).toThrow(
        "El tipo de colectivo debe ser un texto no vacío",
      );
      expect(() => new TipoDeColectivo({})).toThrow(
        "El tipo de colectivo debe ser un texto no vacío",
      );
    });

    it("lanza error si el nombre no pertenece a los valores permitidos", () => {
      expect(() => new TipoDeColectivo({ nombre: "Empresa S.A." })).toThrow(
        /Tipo de colectivo inválido/,
      );
    });

    it("los errores de validación son ValidationError (la API responde 400, no 500)", () => {
      expect(() => new TipoDeColectivo({ nombre: "" })).toThrow(ValidationError);
      expect(() => new TipoDeColectivo({})).toThrow(ValidationError);
      expect(() => new TipoDeColectivo({ nombre: "Cooperativa" })).toThrow(ValidationError);
    });
  });

  describe("Pais y Provincia", () => {
    it("crea Pais con nombre válido y lanza error si está vacío", () => {
      const pais = new Pais({ nombre: "Argentina" });
      expect(pais.nombre).toBe("Argentina");
      expect(() => new Pais({ nombre: "  " })).toThrow(
        "El nombre del país debe ser un texto no vacío",
      );
    });

    it("crea Provincia con nombre válido y lanza error si está vacía", () => {
      const provincia = new Provincia({ nombre: "Buenos Aires" });
      expect(provincia.nombre).toBe("Buenos Aires");
      expect(() => new Provincia({ nombre: "" })).toThrow(
        "El nombre de la provincia debe ser un texto no vacío",
      );
    });

    it("los errores de validación son ValidationError (la API responde 400, no 500)", () => {
      expect(() => new Pais({ nombre: "  " })).toThrow(ValidationError);
      expect(() => new Pais(123)).toThrow(ValidationError);
      expect(() => new Provincia({ nombre: "" })).toThrow(ValidationError);
      expect(() => new Provincia(5)).toThrow(ValidationError);
    });
  });

  describe("Colectivo", () => {
    const tipoValido = new TipoDeColectivo({ nombre: "ONG" });
    const paisValido = new Pais({ nombre: "Argentina" });
    const provinciaValida = new Provincia({ nombre: "Córdoba" });

    it("crea una instancia de Colectivo con todos sus atributos", () => {
      const colectivo = new Colectivo({
        nombre: "Colectivo Semillas",
        descripcion: "Huertas comunitarias urbanas",
        tipo: tipoValido,
        pais: paisValido,
        provincia: provinciaValida,
        ciudad: "Río Cuarto",
      });

      expect(colectivo.id).toBeNull();
      expect(colectivo.nombre).toBe("Colectivo Semillas");
      expect(colectivo.descripcion).toBe("Huertas comunitarias urbanas");
      expect(colectivo.tipo).toBe(tipoValido);
      expect(colectivo.pais).toBe(paisValido);
      expect(colectivo.provincia).toBe(provinciaValida);
      expect(colectivo.ciudad).toBe("Río Cuarto");
      expect(colectivo.proyectos).toEqual([]);
    });

    it("crea un Colectivo sólo con campos obligatorios (sin ubicación)", () => {
      const colectivo = new Colectivo({
        nombre: "Comedor Esperanza",
        descripcion: "Asistencia alimentaria barrial",
        tipo: tipoValido,
      });

      expect(colectivo.nombre).toBe("Comedor Esperanza");
      expect(colectivo.pais).toBeNull();
      expect(colectivo.provincia).toBeNull();
      expect(colectivo.ciudad).toBeNull();
      expect(colectivo.proyectos).toEqual([]);
    });

    it("lanza error si falta el nombre", () => {
      expect(
        () =>
          new Colectivo({
            nombre: "",
            descripcion: "Descripción",
            tipo: tipoValido,
          }),
      ).toThrow("El nombre del colectivo es obligatorio y debe ser un texto no vacío");
    });

    it("lanza error si falta la descripción", () => {
      expect(
        () =>
          new Colectivo({
            nombre: "Nombre",
            descripcion: "   ",
            tipo: tipoValido,
          }),
      ).toThrow("La descripción del colectivo es obligatoria y debe ser un texto no vacío");
    });

    it("lanza error si el tipo no es una instancia de TipoDeColectivo", () => {
      expect(
        () =>
          new Colectivo({
            nombre: "Nombre",
            descripcion: "Descripción",
            tipo: "ONG",
          }),
      ).toThrow("El tipo de colectivo es obligatorio y debe ser una instancia de TipoDeColectivo");
    });

    it("lanza error si el país o provincia no son instancias correspondientes", () => {
      expect(
        () =>
          new Colectivo({
            nombre: "Nombre",
            descripcion: "Descripción",
            tipo: tipoValido,
            pais: "Argentina",
          }),
      ).toThrow("El país debe ser una instancia de Pais");

      expect(
        () =>
          new Colectivo({
            nombre: "Nombre",
            descripcion: "Descripción",
            tipo: tipoValido,
            provincia: "Buenos Aires",
          }),
      ).toThrow("La provincia debe ser una instancia de Provincia");
    });

    it.each([
      ["nombre vacío", { nombre: "  " }],
      ["descripción vacía", { descripcion: "" }],
      ["tipo que no es un TipoDeColectivo", { tipo: "ONG" }],
      ["país que no es un Pais", { pais: "Argentina" }],
      ["provincia que no es una Provincia", { provincia: "Córdoba" }],
      ["ciudad vacía", { ciudad: "" }],
      ["ciudad con solo espacios", { ciudad: "   " }],
    ])("lanza ValidationError (la API responde 400, no 500) con %s", (_caso, datosInvalidos) => {
      expect(
        () =>
          new Colectivo({
            nombre: "Red Solidaria",
            descripcion: "Red comunitaria",
            tipo: tipoValido,
            ...datosInvalidos,
          }),
      ).toThrow(ValidationError);
    });

    it("lanza ValidationError al agregar un proyecto nulo", () => {
      const colectivo = new Colectivo({
        nombre: "Red Solidaria",
        descripcion: "Red comunitaria",
        tipo: tipoValido,
      });
      expect(() => colectivo.agregarProyecto(null)).toThrow(ValidationError);
    });

    it("agrega proyectos correctamente a través del método de dominio", () => {
      const colectivo = new Colectivo({
        nombre: "Red Solidaria",
        descripcion: "Red comunitaria",
        tipo: tipoValido,
      });

      const proyecto = { id: 101, titulo: "Recolección de abrigos" };
      colectivo.agregarProyecto(proyecto);

      expect(colectivo.proyectos).toHaveLength(1);
      expect(colectivo.proyectos[0]).toEqual(proyecto);
    });

    it("quita un proyecto por id, tanto si guarda ids como proyectos completos", () => {
      const colectivo = new Colectivo({
        nombre: "Red Solidaria",
        descripcion: "Red comunitaria",
        tipo: tipoValido,
      });
      const completo = { id: "101", titulo: "Recolección de abrigos" };
      colectivo.agregarProyecto(completo);
      colectivo.agregarProyecto("102");
      colectivo.agregarProyecto("103");

      colectivo.quitarProyecto("101");
      colectivo.quitarProyecto("102");

      expect(colectivo.proyectos).toEqual(["103"]);
    });

    it("no cambia nada si el proyecto a quitar no está", () => {
      const colectivo = new Colectivo({
        nombre: "Red Solidaria",
        descripcion: "Red comunitaria",
        tipo: tipoValido,
      });
      colectivo.agregarProyecto("103");

      colectivo.quitarProyecto("999");

      expect(colectivo.proyectos).toEqual(["103"]);
    });

    it("lanza error al intentar agregar un proyecto nulo o indefinido", () => {
      const colectivo = new Colectivo({
        nombre: "Red Solidaria",
        descripcion: "Red comunitaria",
        tipo: tipoValido,
      });

      expect(() => colectivo.agregarProyecto(null)).toThrow(
        "El proyecto a agregar no puede ser nulo o indefinido",
      );
    });
  });
});

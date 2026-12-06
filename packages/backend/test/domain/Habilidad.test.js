
import { Habilidad } from "../../domain/Habilidad.js";

describe("Habilidad", () => {
  it("se crea correctamente con titulo, codigo y descripcion", () => {
    const habilidad = new Habilidad({ titulo: "Node.js", codigo: "NODE", descripcion: "Backend con Node" });
    expect(habilidad.titulo).toBe("Node.js");
    expect(habilidad.codigo).toBe("NODE");
    expect(habilidad.descripcion).toBe("Backend con Node");
  });

  it("lanza un error si falta el titulo", () => {
    expect(() => new Habilidad({ codigo: "NODE" })).toThrow();
  });

  it("lanza un error si falta el codigo", () => {
    expect(() => new Habilidad({ titulo: "Node.js" })).toThrow();
  });

  describe("codigoDesdeTitulo", () => {
    it.each([
      ["Desarrollo Web React", "desarrollo_web_react"],
      ["Node.js", "node_js"],
      ["Testing E2E con Cypress", "testing_e2e_con_cypress"],
      ["Diseño UX/UI", "diseno_ux_ui"],
      ["Análisis de Datos", "analisis_de_datos"],
    ])("normaliza '%s' como '%s'", (titulo, codigo) => {
      expect(Habilidad.codigoDesdeTitulo(titulo)).toBe(codigo);
    });

    it("ignora los espacios y símbolos al principio, al final y repetidos", () => {
      expect(Habilidad.codigoDesdeTitulo("  Docker   y -- Despliegue!! ")).toBe("docker_y_despliegue");
    });

    it("da el mismo código para títulos que solo difieren en mayúsculas, tildes o espacios", () => {
      expect(Habilidad.codigoDesdeTitulo("Análisis  de DATOS")).toBe(
        Habilidad.codigoDesdeTitulo("analisis de datos"),
      );
    });

    it("devuelve cadena vacía si el título no tiene letras ni números", () => {
      expect(Habilidad.codigoDesdeTitulo("!!! ---")).toBe("");
    });

    it("devuelve cadena vacía si el título no es un texto", () => {
      expect(Habilidad.codigoDesdeTitulo(undefined)).toBe("");
      expect(Habilidad.codigoDesdeTitulo(123)).toBe("");
    });
  });
});

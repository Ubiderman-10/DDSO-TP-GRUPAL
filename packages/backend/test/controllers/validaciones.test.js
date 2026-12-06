import { listaDeQuery, validarSinHtmlPeligroso } from "../../controllers/validaciones.js";
import { ValidationError } from "../../errors/ValidationError.js";

describe("validarSinHtmlPeligroso", () => {
  it("no lanza error para texto limpio", () => {
    expect(() => validarSinHtmlPeligroso("Texto normal", "titulo")).not.toThrow();
    expect(() => validarSinHtmlPeligroso("", "titulo")).not.toThrow();
    expect(() => validarSinHtmlPeligroso(null, "titulo")).not.toThrow();
  });

  it("lanza ValidationError si contiene etiquetas <script> o <iframe>", () => {
    expect(() => validarSinHtmlPeligroso("<script>alert(1)</script>", "descripcion")).toThrow(ValidationError);
    expect(() => validarSinHtmlPeligroso('<iframe src="x"></iframe>', "descripcion")).toThrow(ValidationError);
  });
});

describe("listaDeQuery", () => {
  it("devuelve un array vacío si el parámetro no viene", () => {
    expect(listaDeQuery({}, "habilidades")).toEqual([]);
  });

  it("separa por coma, recorta espacios y descarta vacíos y repetidos", () => {
    expect(listaDeQuery({ habilidades: " react , cypress,,react " }, "habilidades")).toEqual(["react", "cypress"]);
  });

  it("un solo valor devuelve un array de uno", () => {
    expect(listaDeQuery({ habilidades: "react" }, "habilidades")).toEqual(["react"]);
  });

  it("rechaza lo que no es texto (un array o un objeto armado en la query: inyección NoSQL)", () => {
    expect(() => listaDeQuery({ habilidades: ["a", "b"] }, "habilidades")).toThrow(ValidationError);
    expect(() => listaDeQuery({ habilidades: { $ne: "" } }, "habilidades")).toThrow(ValidationError);
  });

  it("rechaza más valores que el máximo", () => {
    const muchos = Array.from({ length: 21 }, (_, i) => `h${i}`).join(",");
    expect(() => listaDeQuery({ habilidades: muchos }, "habilidades")).toThrow(ValidationError);
  });

  it("rechaza un valor demasiado largo", () => {
    expect(() => listaDeQuery({ habilidades: "a".repeat(101) }, "habilidades")).toThrow(ValidationError);
  });
});
import { contieneHtmlPeligroso, sanitizarHtml, sanitizarObjeto } from "../../utils/sanitizador.js";

describe("sanitizador", () => {
  describe("contieneHtmlPeligroso", () => {
    it("devuelve false para texto plano o valores no string", () => {
      expect(contieneHtmlPeligroso("Texto normal sin etiquetas")).toBe(false);
      expect(contieneHtmlPeligroso("Comparación 1 < 2 y 3 > 2")).toBe(false);
      expect(contieneHtmlPeligroso(123)).toBe(false);
      expect(contieneHtmlPeligroso(null)).toBe(false);
    });

    it("detecta etiquetas <script> y sus variantes", () => {
      expect(contieneHtmlPeligroso("<script>alert(1)</script>")).toBe(true);
      expect(contieneHtmlPeligroso("<SCRIPT SRC='malicious.js'></SCRIPT>")).toBe(true);
      expect(contieneHtmlPeligroso("<script type='text/javascript'>")).toBe(true);
    });

    it("detecta etiquetas <iframe> y otros embebidos", () => {
      expect(contieneHtmlPeligroso('<iframe src="http://evil.com"></iframe>')).toBe(true);
      expect(contieneHtmlPeligroso('<IFRAME WIDTH="500"></IFRAME>')).toBe(true);
      expect(contieneHtmlPeligroso('<object data="exploit.swf"></object>')).toBe(true);
      expect(contieneHtmlPeligroso('<embed src="exploit.swf">')).toBe(true);
      expect(contieneHtmlPeligroso('<applet code="Malicious.class"></applet>')).toBe(true);
    });

    it("detecta manejadores de eventos (onload, onerror, etc.) y javascript:", () => {
      expect(contieneHtmlPeligroso('<img src="x" onerror="alert(1)">')).toBe(true);
      expect(contieneHtmlPeligroso('<div onclick="malicious()">')).toBe(true);
      expect(contieneHtmlPeligroso('<a href="javascript:alert(1)">click</a>')).toBe(true);
    });
  });

  describe("sanitizarHtml", () => {
    it("elimina etiquetas <script> completas con su contenido", () => {
      const entrada = "Hola <script>alert('hack');</script> mundo";
      expect(sanitizarHtml(entrada)).toBe("Hola  mundo");
    });

    it("elimina etiquetas <iframe> completas", () => {
      const entrada = 'Mira este mapa <iframe src="http://sitio-malicioso.com"></iframe> por favor';
      expect(sanitizarHtml(entrada)).toBe("Mira este mapa  por favor");
    });

    it("elimina etiquetas <object>, <embed>, <style> y <applet>", () => {
      expect(sanitizarHtml('Texto <object data="malware.swf">contenido</object> final')).toBe("Texto  final");
      expect(sanitizarHtml('Texto <embed src="flash.swf"> final')).toBe("Texto  final");
      expect(sanitizarHtml('Texto <style>body { display: none; }</style> final')).toBe("Texto  final");
    });

    it("elimina manejadores de eventos inline como onload y onerror", () => {
      const entrada = '<img src="foto.png" onerror="alert(1)" onload="evil()">';
      expect(sanitizarHtml(entrada)).toBe('<img src="foto.png">');
    });

    it("elimina enlaces con pseudoprotocolo javascript:", () => {
      const entrada = '<a href="javascript:alert(document.cookie)">Mi perfil</a>';
      expect(sanitizarHtml(entrada)).toBe("<a>Mi perfil</a>");
    });

    it("preserva texto seguro con caracteres matemáticos o markdown", () => {
      const textoSeguro = "Requisitos: Experiencia en Node.js > 2 años & React. 1 < 3.";
      expect(sanitizarHtml(textoSeguro)).toBe(textoSeguro);
    });
  });

  describe("sanitizarObjeto", () => {
    it("recorre objetos recursivamente sanitizando todos sus campos de texto", () => {
      const payload = {
        titulo: "Proyecto Seguro <script>alert(1)</script>",
        descripcion: 'Detalle con <iframe src="malware.org"></iframe> limpio',
        numero: 42,
        anidado: {
          presentacion: 'Hola <img src="x" onerror="alert(2)"> a todos',
          habilidades: ["React", "Node <script>eval()</script>"],
        },
      };

      const sanitizado = sanitizarObjeto(payload);

      expect(sanitizado.titulo).toBe("Proyecto Seguro");
      expect(sanitizado.descripcion).toBe("Detalle con  limpio");
      expect(sanitizado.numero).toBe(42);
      expect(sanitizado.anidado.presentacion).toBe('Hola <img src="x"> a todos');
      expect(sanitizado.anidado.habilidades).toEqual(["React", "Node"]);
    });
  });
});

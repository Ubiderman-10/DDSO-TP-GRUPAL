import { Notificacion } from "../../domain/Notificacion.js";
import { Colectivo } from "../../domain/Colectivo.js";
import { TipoDeColectivo } from "../../domain/TipoDeColectivo.js";
import { PersonaColaboradora } from "../../domain/PersonaColaboradora.js";
import { Perfil, UnidadCompromiso, ModalidadColaboracion } from "../../domain/Perfil.js";
import { Habilidad } from "../../domain/Habilidad.js";
import { MedioDeContacto, TipoMedioContacto } from "../../domain/MedioDeContacto.js";
import { ValidationError } from "../../errors/ValidationError.js";

describe("Dominio: Notificacion", () => {
  let colectivo;
  let persona;
  let perfil;
  let habilidadNode;

  beforeEach(() => {
    colectivo = new Colectivo({
      id: "colectivo-1",
      nombre: "Colectivo Semillas",
      descripcion: "Huertas comunitarias urbanas",
      tipo: new TipoDeColectivo({ nombre: "ONG" }),
    });

    habilidadNode = new Habilidad({ titulo: "Node.js", codigo: "NODE" });

    persona = new PersonaColaboradora({
      nombre: "Ana",
      apellido: "Gómez",
      aceptaMensajeriaInterna: true,
      habilidades: [habilidadNode],
      mediosDeContacto: [
        new MedioDeContacto({ tipo: TipoMedioContacto.EMAIL, valor: "ana@semillas.org" }),
        new MedioDeContacto({ tipo: TipoMedioContacto.WHATSAPP, valor: "+54 9 11 9876-5432" }),
      ],
    });

    const proyectoMock = { id: "proyecto-1", titulo: "Huertas Abiertas" };

    perfil = new Perfil({
      nombre: "Desarrollador Backend",
      descripcion: "Desarrollo de API y servicios",
      unidadCompromiso: UnidadCompromiso.HORAS_SEMANALES,
      cantidadHoras: 10,
      modalidadesColaboracion: [ModalidadColaboracion.GRATUITA],
      habilidadesRequeridas: [habilidadNode],
      habilidadesOpcionales: [],
      proyecto: proyectoMock,
    });
  });

  describe("Instanciación y validaciones", () => {
    it("crea una notificación válida con valores por defecto", () => {
      const notificacion = new Notificacion({
        contenido: "Hola Ana, vimos tu perfil y nos gustaría invitarte al proyecto.",
        colectivo,
        personaColaboradora: persona,
        perfil,
      });

      expect(notificacion.id).toBeNull();
      expect(notificacion.contenido).toBe(
        "Hola Ana, vimos tu perfil y nos gustaría invitarte al proyecto.",
      );
      expect(notificacion.colectivo).toBe(colectivo);
      expect(notificacion.personaColaboradora).toBe(persona);
      expect(notificacion.perfil).toBe(perfil);
      expect(notificacion.fecha).toBeInstanceOf(Date);
      expect(notificacion.mediosExternosUtilizados).toEqual([]);
    });

    it("recorta espacios en el contenido", () => {
      const notificacion = new Notificacion({
        contenido: "   Mensaje con espacios   ",
        colectivo,
        personaColaboradora: persona,
        perfil,
      });

      expect(notificacion.contenido).toBe("Mensaje con espacios");
    });

    it("lanza ValidationError si falta o es vacío el contenido", () => {
      expect(
        () =>
          new Notificacion({
            contenido: "   ",
            colectivo,
            personaColaboradora: persona,
            perfil,
          }),
      ).toThrow(ValidationError);

      expect(
        () =>
          new Notificacion({
            colectivo,
            personaColaboradora: persona,
            perfil,
          }),
      ).toThrow(ValidationError);
    });

    it("lanza ValidationError si falta el colectivo", () => {
      expect(
        () =>
          new Notificacion({
            contenido: "Mensaje válido",
            personaColaboradora: persona,
            perfil,
          }),
      ).toThrow(ValidationError);
    });

    it("lanza ValidationError si falta la persona colaboradora destinataria", () => {
      expect(
        () =>
          new Notificacion({
            contenido: "Mensaje válido",
            colectivo,
            perfil,
          }),
      ).toThrow(ValidationError);
    });

    it("lanza ValidationError si falta el perfil", () => {
      expect(
        () =>
          new Notificacion({
            contenido: "Mensaje válido",
            colectivo,
            personaColaboradora: persona,
          }),
      ).toThrow(ValidationError);
    });

    it("lanza ValidationError si la fecha no es una fecha válida", () => {
      expect(
        () =>
          new Notificacion({
            fecha: "2026-10-14",
            contenido: "Mensaje válido",
            colectivo,
            personaColaboradora: persona,
            perfil,
          }),
      ).toThrow(ValidationError);
    });

    it("normaliza medios de contacto externos si vienen como objetos planos", () => {
      const notificacion = new Notificacion({
        contenido: "Mensaje válido",
        colectivo,
        personaColaboradora: persona,
        perfil,
        mediosExternosUtilizados: [{ tipo: TipoMedioContacto.EMAIL, valor: "ana@test.com" }],
      });

      expect(notificacion.mediosExternosUtilizados[0]).toBeInstanceOf(MedioDeContacto);
      expect(notificacion.mediosExternosUtilizados[0].valor).toBe("ana@test.com");
    });
  });

  describe("Métodos de dominio Notificacion", () => {
    it("fueReplicadaPor devuelve true si contiene un medio del tipo consultado", () => {
      const notificacion = new Notificacion({
        contenido: "Mensaje válido",
        colectivo,
        personaColaboradora: persona,
        perfil,
        mediosExternosUtilizados: [
          new MedioDeContacto({ tipo: TipoMedioContacto.EMAIL, valor: "ana@test.com" }),
        ],
      });

      expect(notificacion.fueReplicadaPor(TipoMedioContacto.EMAIL)).toBe(true);
      expect(notificacion.fueReplicadaPor(TipoMedioContacto.SMS)).toBe(false);
    });

    it("agregarMedioExternoUtilizado agrega el medio y no duplica existentes", () => {
      const notificacion = new Notificacion({
        contenido: "Mensaje válido",
        colectivo,
        personaColaboradora: persona,
        perfil,
      });

      const email = new MedioDeContacto({ tipo: TipoMedioContacto.EMAIL, valor: "ana@test.com" });
      notificacion.agregarMedioExternoUtilizado(email);
      notificacion.agregarMedioExternoUtilizado(
        new MedioDeContacto({ tipo: TipoMedioContacto.EMAIL, valor: "ANA@test.com" }),
      );

      expect(notificacion.mediosExternosUtilizados).toHaveLength(1);
    });

    it("toJSON genera la estructura esperada para serialización", () => {
      const notificacion = new Notificacion({
        id: "notif-123",
        contenido: "Mensaje de prueba",
        colectivo,
        personaColaboradora: persona,
        perfil,
        mediosExternosUtilizados: [
          new MedioDeContacto({ tipo: TipoMedioContacto.EMAIL, valor: "ana@semillas.org" }),
        ],
      });

      const json = notificacion.toJSON();
      expect(json.id).toBe("notif-123");
      expect(json.contenido).toBe("Mensaje de prueba");
      expect(json.colectivoId).toBe("colectivo-1");
      expect(json.colectivoNombre).toBe("Colectivo Semillas");
      expect(json.perfilNombre).toBe("Desarrollador Backend");
      expect(json.mediosExternosUtilizados).toEqual([{ tipo: TipoMedioContacto.EMAIL }]);
    });

    it("toJSON no expone el email ni el teléfono de los medios utilizados", () => {
      const notificacion = new Notificacion({
        contenido: "Mensaje de prueba",
        colectivo,
        personaColaboradora: persona,
        perfil,
        mediosExternosUtilizados: [
          new MedioDeContacto({ tipo: TipoMedioContacto.EMAIL, valor: "ana@semillas.org" }),
          new MedioDeContacto({ tipo: TipoMedioContacto.WHATSAPP, valor: "+54 9 11 9876-5432" }),
        ],
      });

      const serializado = JSON.stringify(notificacion);
      expect(serializado).not.toContain("ana@semillas.org");
      expect(serializado).not.toContain("9876");
    });

    it("toJSON informa solo el id de la persona y del perfil, nunca el objeto completo", () => {
      const notificacion = new Notificacion({
        contenido: "Mensaje de prueba",
        colectivo,
        personaColaboradora: { ...persona, id: "persona-7" },
        perfil,
      });

      const json = notificacion.toJSON();
      expect(json.personaColaboradoraId).toBe("persona-7");
      expect(json.perfilId).toBeNull();
      expect(JSON.stringify(json)).not.toContain("mediosDeContacto");
    });

    it("toJSON informa el proyecto si se registró, y null en los mensajes guardados sin él", () => {
      const conProyecto = new Notificacion({ contenido: "Hola", colectivo, perfil, personaColaboradora: "p-1", proyecto: { id: "proy-1", titulo: "Portal" } });
      const sinProyecto = new Notificacion({ contenido: "Hola", colectivo, perfil, personaColaboradora: "p-1" });

      expect(conProyecto.toJSON()).toMatchObject({ proyectoId: "proy-1", proyectoTitulo: "Portal" });
      expect(sinProyecto.toJSON()).toMatchObject({ proyectoId: null, proyectoTitulo: null });
    });

    it("toJSON informa el nombre de la persona si viene poblada, y null si solo viene el id", () => {
      const conPersona = new Notificacion({ contenido: "Hola", colectivo, perfil, personaColaboradora: { id: "p-1", nombreFantasia: "Yacaré" } });
      const soloId = new Notificacion({ contenido: "Hola", colectivo, perfil, personaColaboradora: "p-1" });

      expect(conPersona.toJSON().personaColaboradoraNombre).toBe("Yacaré");
      expect(soloId.toJSON().personaColaboradoraNombre).toBeNull();
    });
  });

  describe("Interacción Colectivo y PersonaColaboradora", () => {
    it("contactarColaborador envía notificación y la registra en emisor y receptor si acepta mensajería interna", () => {
      const notificacion = colectivo.contactarColaborador({
        personaColaboradora: persona,
        perfil,
        contenido: "Te invitamos a sumarte a nuestro proyecto",
        replicarPorMediosExternos: false,
      });

      expect(colectivo.notificacionesEnviadas).toContain(notificacion);
      expect(persona.notificacionesRecibidas).toContain(notificacion);
      expect(notificacion.mediosExternosUtilizados).toHaveLength(0);
    });

    it("contactarColaborador con replicarPorMediosExternos toma los medios registrados de la persona", () => {
      const notificacion = colectivo.contactarColaborador({
        personaColaboradora: persona,
        perfil,
        contenido: "Te invitamos a sumarte a nuestro proyecto",
        replicarPorMediosExternos: true,
      });

      expect(notificacion.mediosExternosUtilizados).toHaveLength(2);
      expect(notificacion.fueReplicadaPor(TipoMedioContacto.EMAIL)).toBe(true);
      expect(notificacion.fueReplicadaPor(TipoMedioContacto.WHATSAPP)).toBe(true);
    });

    it("contactarColaborador lanza ValidationError si la persona no acepta mensajería interna", () => {
      const personaReticente = new PersonaColaboradora({
        nombre: "Carlos",
        apellido: "Pérez",
        aceptaMensajeriaInterna: false,
      });

      expect(() =>
        colectivo.contactarColaborador({
          personaColaboradora: personaReticente,
          perfil,
          contenido: "Hola Carlos",
        }),
      ).toThrow(ValidationError);
      expect(colectivo.notificacionesEnviadas).toHaveLength(0);
    });

    it("enviarNotificacion lanza ValidationError si la notificación recibida es nula", () => {
      expect(() => colectivo.enviarNotificacion(null)).toThrow(ValidationError);
    });

    it("personaColaboradora.recibirNotificacion lanza ValidationError si la notificación es nula", () => {
      expect(() => persona.recibirNotificacion(null)).toThrow(ValidationError);
    });
  });
});

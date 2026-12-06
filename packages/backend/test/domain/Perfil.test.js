import { ConflictError } from "../../errors/ConflictError.js";
import { Perfil, UnidadCompromiso, ModalidadColaboracion, Coincidencia } from "../../domain/Perfil.js";
import { Habilidad } from "../../domain/Habilidad.js";
import { PersonaColaboradora } from "../../domain/PersonaColaboradora.js";

describe("Dominio: Perfil", () => {

    const habilidadReact = new Habilidad({ titulo: "Desarrollo Web React", codigo: "react", descripcion: "Uso de React" });
    const habilidadAngular = new Habilidad({ titulo: "Desarrollo Web Angular", codigo: "angular", descripcion: "Uso de Angular" });

    const proyectoFalso = { id: 1, titulo: "Proyecto de prueba" };

    const datosValidos = {
        nombre: "Tester",
        descripcion: "Testing E2E del sistema",
        unidadCompromiso: UnidadCompromiso.HORAS_MENSUALES,
        cantidadHoras: 5,
        modalidadesColaboracion: [ModalidadColaboracion.GRATUITA],
        habilidadesRequeridas: [habilidadReact],
        habilidadesOpcionales: [],
        proyecto: proyectoFalso,
    };

    describe("Constructor", () => {

        it("error si falta el nombre", () => {

            const { nombre, ...sinNombre } = datosValidos;

            expect(() => new Perfil(sinNombre)).toThrow("El perfil debe tener un nombre");
        })

        it("error si falta la descripcion", () => {

            const { descripcion, ...sinDescripcion } = datosValidos;

            expect(() => new Perfil(sinDescripcion)).toThrow("El perfil debe tener una descripcion");
        })

        it("error si no hay unidad compromiso o si no es un valor permitido", () => {

            const { unidadCompromiso, ...sinUnidadCompromiso } = datosValidos;

            expect(() => new Perfil(sinUnidadCompromiso)).toThrow("La unidad de compromiso debe ser alguna de las siguientes: " +
                Object.values(UnidadCompromiso).join(", "));

            expect(() => new Perfil({ ...sinUnidadCompromiso, unidadCompromiso: "Horas" })).toThrow("La unidad de compromiso debe ser alguna de las siguientes: " +
                Object.values(UnidadCompromiso).join(", "));
        })

        it("error si no hay cantidad de horas, es negativa o no es entera", () => {

            const { cantidadHoras, ...sinCantidadHoras } = datosValidos;

            expect(() => new Perfil(sinCantidadHoras)).toThrow("La cantidad de horas debe ser un número entero positivo");

            expect(() => new Perfil({ ...sinCantidadHoras, cantidadHoras: 0 })).toThrow("La cantidad de horas debe ser un número entero positivo");

            expect(() => new Perfil({ ...sinCantidadHoras, cantidadHoras: "5" })).toThrow("La cantidad de horas debe ser un número entero positivo");
        })

        it("error si no hay modalidades de colaboración o contienen un valor inválido", () => {

            const { modalidadesColaboracion, ...sinModalidades } = datosValidos;

            expect(() => new Perfil(sinModalidades)).toThrow("El perfil debe tener al menos una modalidad de colaboración: " +
                Object.values(ModalidadColaboracion).join(", "));

            expect(() => new Perfil({ ...sinModalidades, modalidadesColaboracion: [] })).toThrow("El perfil debe tener al menos una modalidad de colaboración: " +
                Object.values(ModalidadColaboracion).join(", "));

            expect(() => new Perfil({ ...sinModalidades, modalidadesColaboracion: "Gratuita" })).toThrow("El perfil debe tener al menos una modalidad de colaboración: " +
                Object.values(ModalidadColaboracion).join(", "));

            expect(() => new Perfil({ ...sinModalidades, modalidadesColaboracion: ["Modalidad inventada"] })).toThrow("El perfil debe tener al menos una modalidad de colaboración: " +
                Object.values(ModalidadColaboracion).join(", "));
        })

        it("error si no hay habilidades requeridas, no es un array, o algún elemento no es una Habilidad", () => {

            const { habilidadesRequeridas, ...sinHabilidadesRequeridas } = datosValidos;

            expect(() => new Perfil(sinHabilidadesRequeridas)).toThrow("El perfil debe tener al menos una habilidad requerida, y todas deben ser instancias de Habilidad");

            expect(() => new Perfil({ ...sinHabilidadesRequeridas, habilidadesRequeridas: [] })).toThrow("El perfil debe tener al menos una habilidad requerida, y todas deben ser instancias de Habilidad");

            expect(() => new Perfil({ ...sinHabilidadesRequeridas, habilidadesRequeridas: "react" })).toThrow("El perfil debe tener al menos una habilidad requerida, y todas deben ser instancias de Habilidad");

            expect(() => new Perfil({ ...sinHabilidadesRequeridas, habilidadesRequeridas: ["react"] })).toThrow("El perfil debe tener al menos una habilidad requerida, y todas deben ser instancias de Habilidad");
        })

        it("error si habilidadesOpcionales no es un array, o algún elemento no es una Habilidad (puede estar vacío)", () => {

            const { habilidadesOpcionales, ...sinHabilidadesOpcionales } = datosValidos;

            expect(() => new Perfil({ ...sinHabilidadesOpcionales, habilidadesOpcionales: "react" })).toThrow("Las habilidades opcionales deben venir en un array de instancias de Habilidad");

            expect(() => new Perfil({ ...sinHabilidadesOpcionales, habilidadesOpcionales: ["react"] })).toThrow("Las habilidades opcionales deben venir en un array de instancias de Habilidad");

            // caso feliz de esta regla puntual: vacío es válido
            expect(() => new Perfil({ ...sinHabilidadesOpcionales, habilidadesOpcionales: [] })).not.toThrow();
        })

        it("error si falta el proyecto", () => {

            const { proyecto, ...sinProyecto } = datosValidos;

            expect(() => new Perfil(sinProyecto)).toThrow("El perfil debe tener un proyecto asignado");
        })

        it("crea un perfil válido con todos los datos asignados", () => {

            const perfil = new Perfil(datosValidos);

            expect(perfil.nombre).toBe(datosValidos.nombre);
            expect(perfil.descripcion).toBe(datosValidos.descripcion);
            expect(perfil.unidadCompromiso).toBe(datosValidos.unidadCompromiso);
            expect(perfil.cantidadHoras).toBe(datosValidos.cantidadHoras);
            expect(perfil.modalidadesColaboracion).toEqual(datosValidos.modalidadesColaboracion);
            expect(perfil.habilidadesRequeridas).toEqual(datosValidos.habilidadesRequeridas);
            expect(perfil.habilidadesOpcionales).toEqual(datosValidos.habilidadesOpcionales);
            expect(perfil.proyecto).toBe(datosValidos.proyecto);
        })

    })

    describe("actualizarHabilidades", () => {

        it("reemplaza habilidadesRequeridas y habilidadesOpcionales cuando son válidas", () => {

            const perfil = new Perfil(datosValidos);

            perfil.actualizarHabilidades({ habilidadesRequeridas: [habilidadReact, habilidadAngular], habilidadesOpcionales: [habilidadAngular] });

            expect(perfil.habilidadesRequeridas).toEqual([habilidadReact, habilidadAngular]);
            expect(perfil.habilidadesOpcionales).toEqual([habilidadAngular]);
        })

        it("lanza error si se intenta dejar habilidadesRequeridas vacío", () => {

            const perfil = new Perfil(datosValidos);

            expect(() => perfil.actualizarHabilidades({ habilidadesRequeridas: [], habilidadesOpcionales: [] }))
                .toThrow("El perfil debe tener al menos una habilidad requerida, y todas deben ser instancias de Habilidad");
        })

        it("lanza error si alguna habilidadOpcional no es una Habilidad", () => {

            const perfil = new Perfil(datosValidos);

            expect(() => perfil.actualizarHabilidades({ habilidadesRequeridas: [habilidadReact], habilidadesOpcionales: ["angular"] }))
                .toThrow("Las habilidades opcionales deben venir en un array de instancias de Habilidad");
        })

    })

    describe("actualizarDatos", () => {

        it("reemplaza solo los campos que vienen definidos", () => {

            const perfil = new Perfil(datosValidos);

            perfil.actualizarDatos({ nombre: "QA Senior", cantidadHoras: 10 });

            expect(perfil.nombre).toBe("QA Senior");
            expect(perfil.cantidadHoras).toBe(10);
            expect(perfil.descripcion).toBe(datosValidos.descripcion);
            expect(perfil.unidadCompromiso).toBe(datosValidos.unidadCompromiso);
            expect(perfil.modalidadesColaboracion).toEqual(datosValidos.modalidadesColaboracion);
        })

        it("lanza error si algún valor nuevo es inválido", () => {

            const perfil = new Perfil(datosValidos);

            expect(() => perfil.actualizarDatos({ cantidadHoras: 0 })).toThrow("La cantidad de horas debe ser un número entero positivo");

            expect(() => perfil.actualizarDatos({ unidadCompromiso: "Horas diarias" })).toThrow("La unidad de compromiso debe ser alguna de las siguientes");

            expect(() => perfil.actualizarDatos({ modalidadesColaboracion: [] })).toThrow("El perfil debe tener al menos una modalidad de colaboración");
        })

        it("toma null como un valor (y falla), no como 'sin cambios'", () => {

            const perfil = new Perfil(datosValidos);

            expect(() => perfil.actualizarDatos({ nombre: null })).toThrow("El perfil debe tener un nombre");
        })

        it("no modifica nada si alguno de los cambios es inválido", () => {

            const perfil = new Perfil(datosValidos);

            expect(() => perfil.actualizarDatos({ nombre: "Otro nombre", cantidadHoras: -3 })).toThrow();

            expect(perfil.nombre).toBe(datosValidos.nombre);
            expect(perfil.cantidadHoras).toBe(datosValidos.cantidadHoras);
        })

    })

    describe("esCompatibleCon", () => {

        it("devuelve true si la persona tiene al menos una habilidad requerida", () => {

            const perfil = new Perfil(datosValidos);
            const personaConReact = new PersonaColaboradora({ nombre: "Ana", apellido: "Gómez", habilidades: [habilidadReact] });

            expect(perfil.esCompatibleCon(personaConReact)).toBe(true);
        })

        it("devuelve false si la persona no tiene ninguna habilidad requerida", () => {

            const perfil = new Perfil(datosValidos);
            const personaConAngular = new PersonaColaboradora({ nombre: "Beto", apellido: "Díaz", habilidades: [habilidadAngular] });

            expect(perfil.esCompatibleCon(personaConAngular)).toBe(false);
        })

    })

    describe("coincidenciaCon y habilidadesFaltantesDe", () => {

        const perfilConDosRequeridas = () => new Perfil({ ...datosValidos, habilidadesRequeridas: [habilidadReact, habilidadAngular] });

        it("es TOTAL si la persona tiene todas las requeridas, y no le falta ninguna", () => {

            const persona = new PersonaColaboradora({ nombre: "Ana", apellido: "Gómez", habilidades: [habilidadReact, habilidadAngular] });

            expect(perfilConDosRequeridas().coincidenciaCon(persona)).toBe(Coincidencia.TOTAL);
            expect(perfilConDosRequeridas().habilidadesFaltantesDe(persona)).toEqual([]);
        })

        it("es PARCIAL si tiene alguna, e informa las que le faltan", () => {

            const persona = new PersonaColaboradora({ nombre: "Beto", apellido: "Díaz", habilidades: [habilidadReact] });

            expect(perfilConDosRequeridas().coincidenciaCon(persona)).toBe(Coincidencia.PARCIAL);
            expect(perfilConDosRequeridas().habilidadesFaltantesDe(persona).map((h) => h.codigo)).toEqual(["angular"]);
        })

        it("es null si no tiene ninguna requerida (no puede postularse)", () => {

            const persona = new PersonaColaboradora({ nombre: "Carla", apellido: "Ruiz", habilidades: [] });

            expect(perfilConDosRequeridas().coincidenciaCon(persona)).toBeNull();
        })

    })

    describe("cuposDisponibles", () => {

        it("descuenta las aceptadas del límite", () => {

            expect(new Perfil({ ...datosValidos, limiteColaboraciones: 3 }).cuposDisponibles(2)).toBe(1);
        })

        it("no baja de cero aunque haya más aceptadas que el límite", () => {

            expect(new Perfil({ ...datosValidos, limiteColaboraciones: 1 }).cuposDisponibles(2)).toBe(0);
        })

        it("es null si el perfil no tiene límite", () => {

            expect(new Perfil(datosValidos).cuposDisponibles(5)).toBeNull();
        })

    })

    describe("afinidadCon", () => {

        const habilidadSoapUI = new Habilidad({ titulo: "Uso de SoapUI", codigo: "soapui", descripcion: "Pruebas de servicios" });

        const perfilConOpcionales = () => new Perfil({
            ...datosValidos,
            habilidadesOpcionales: [habilidadAngular, habilidadSoapUI],
        });

        it("devuelve la cantidad de habilidades opcionales que tiene la persona", () => {

            const persona = new PersonaColaboradora({ nombre: "Ana", apellido: "Gómez", habilidades: [habilidadReact, habilidadAngular, habilidadSoapUI] });

            expect(perfilConOpcionales().afinidadCon(persona)).toBe(2);
        })

        it("cuenta solo las opcionales que la persona tiene", () => {

            const persona = new PersonaColaboradora({ nombre: "Beto", apellido: "Díaz", habilidades: [habilidadReact, habilidadAngular] });

            expect(perfilConOpcionales().afinidadCon(persona)).toBe(1);
        })

        it("devuelve 0 si la persona no tiene ninguna opcional", () => {

            const persona = new PersonaColaboradora({ nombre: "Carla", apellido: "Ruiz", habilidades: [habilidadReact] });

            expect(perfilConOpcionales().afinidadCon(persona)).toBe(0);
        })

        it("devuelve 0 si el perfil no tiene habilidades opcionales", () => {

            const persona = new PersonaColaboradora({ nombre: "Ana", apellido: "Gómez", habilidades: [habilidadReact, habilidadAngular, habilidadSoapUI] });

            expect(new Perfil(datosValidos).afinidadCon(persona)).toBe(0);
        })

    })

    describe("limiteColaboraciones", () => {

        it("es opcional: sin límite queda en null", () => {
            const perfil = new Perfil(datosValidos);

            expect(perfil.limiteColaboraciones).toBeNull();
            expect(perfil.tieneLimiteDeColaboraciones()).toBe(false);
        })

        it("acepta un entero positivo", () => {
            const perfil = new Perfil({ ...datosValidos, limiteColaboraciones: 3 });

            expect(perfil.limiteColaboraciones).toBe(3);
            expect(perfil.tieneLimiteDeColaboraciones()).toBe(true);
        })

        it("error si es cero, negativo, decimal o no es un número", () => {
            for (const invalido of [0, -1, 1.5, "3", NaN]) {
                expect(() => new Perfil({ ...datosValidos, limiteColaboraciones: invalido }))
                    .toThrow("El límite de colaboraciones debe ser un número entero positivo");
            }
        })

        it("actualizarDatos cambia el límite, lo borra con null y lo conserva si no viene", () => {
            const perfil = new Perfil({ ...datosValidos, limiteColaboraciones: 3 });

            perfil.actualizarDatos({ nombre: "Otro nombre" });
            expect(perfil.limiteColaboraciones).toBe(3);

            perfil.actualizarDatos({ limiteColaboraciones: 5 });
            expect(perfil.limiteColaboraciones).toBe(5);

            perfil.actualizarDatos({ limiteColaboraciones: null });
            expect(perfil.limiteColaboraciones).toBeNull();
        })

        it("actualizarDatos con un límite inválido no modifica nada", () => {
            const perfil = new Perfil({ ...datosValidos, limiteColaboraciones: 3 });

            expect(() => perfil.actualizarDatos({ nombre: "Nuevo", limiteColaboraciones: 0 })).toThrow("El límite de colaboraciones debe ser un número entero positivo");

            expect(perfil.nombre).toBe(datosValidos.nombre);
            expect(perfil.limiteColaboraciones).toBe(3);
        })

        it("limiteAlcanzado: sin límite nunca se alcanza; con límite se alcanza al llegar a la cantidad", () => {
            const sinLimite = new Perfil(datosValidos);
            const conLimite = new Perfil({ ...datosValidos, limiteColaboraciones: 2 });

            expect(sinLimite.limiteAlcanzado(1000)).toBe(false);
            expect(conLimite.limiteAlcanzado(0)).toBe(false);
            expect(conLimite.limiteAlcanzado(1)).toBe(false);
            expect(conLimite.limiteAlcanzado(2)).toBe(true);
            expect(conLimite.limiteAlcanzado(3)).toBe(true);
        })
    })

    describe("postulaciones", () => {

        it("un perfil nuevo arranca sin postulaciones", () => {
            const perfil = new Perfil(datosValidos);

            expect(perfil.postulaciones).toEqual([]);
        })

        it("cada perfil tiene su propio array de postulaciones", () => {
            const uno = new Perfil(datosValidos);
            const otro = new Perfil(datosValidos);

            uno.postulaciones.push({ estado: "Pendiente" });

            expect(otro.postulaciones).toEqual([]);
        })
    })

    describe("validarQueElLimiteNoQuedeBajoLasAceptadas", () => {

        const conLimite = (limite) => new Perfil({ ...datosValidos, limiteColaboraciones: limite });

        it("sin límite no hay nada que validar, sin importar cuántas hay aceptadas", () => {
            expect(() => conLimite(null).validarQueElLimiteNoQuedeBajoLasAceptadas(500)).not.toThrow();
        })

        it("deja pasar un límite mayor a las aceptadas", () => {
            expect(() => conLimite(5).validarQueElLimiteNoQuedeBajoLasAceptadas(3)).not.toThrow();
        })

        it("deja pasar un límite igual a las aceptadas (el cupo queda completo)", () => {
            expect(() => conLimite(3).validarQueElLimiteNoQuedeBajoLasAceptadas(3)).not.toThrow();
        })

        it("rechaza con 409 un límite menor a las aceptadas", () => {
            expect(() => conLimite(2).validarQueElLimiteNoQuedeBajoLasAceptadas(3)).toThrow(ConflictError);
            expect(() => conLimite(2).validarQueElLimiteNoQuedeBajoLasAceptadas(3))
                .toThrow("No se puede bajar el límite a 2: el perfil ya tiene 3 colaboraciones aceptadas");
        })
    })
})
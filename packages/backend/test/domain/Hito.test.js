import { Hito } from "../../domain/Hito.js";

describe("Dominio: Hito", () => {

    const proyectoFalso = { id: 1, titulo: "Proyecto de prueba" };

    const datosValidos = {
        descripcion: "Avance inicial del proyecto",
        porcentajeConcrecion: 20,
        proyecto: proyectoFalso,
    };

    describe("Constructor", () => {

        it("error si falta la descripcion", () => {

            const { descripcion, ...sinDescripcion } = datosValidos;

            expect(() => new Hito(sinDescripcion)).toThrow("El hito debe tener una descripcion");
        })

        it("error si el porcentaje de concreción es negativo, mayor a 100 o no es entero", () => {

            const { porcentajeConcrecion, ...sinPorcentaje } = datosValidos;

            expect(() => new Hito({ ...sinPorcentaje, porcentajeConcrecion: -1 })).toThrow("El porcentaje de concreción debe ser un número entero entre 0 y 100");

            expect(() => new Hito({ ...sinPorcentaje, porcentajeConcrecion: 101 })).toThrow("El porcentaje de concreción debe ser un número entero entre 0 y 100");

            expect(() => new Hito({ ...sinPorcentaje, porcentajeConcrecion: 50.5 })).toThrow("El porcentaje de concreción debe ser un número entero entre 0 y 100");
        })

        it("error si falta el proyecto", () => {

            const { proyecto, ...sinProyecto } = datosValidos;

            expect(() => new Hito(sinProyecto)).toThrow("El hito debe tener un proyecto asignado");
        })

        it("crea un hito válido, con fecha actual por default", () => {

            const hito = new Hito(datosValidos);

            expect(hito.descripcion).toBe(datosValidos.descripcion);
            expect(hito.porcentajeConcrecion).toBe(datosValidos.porcentajeConcrecion);
            expect(hito.proyecto).toBe(datosValidos.proyecto);
            expect(hito.fecha).toBeInstanceOf(Date);
        })

        it("usa la fecha pasada por parámetro en vez del default, si se provee", () => {

            const fechaFija = new Date("2026-01-01");

            const hito = new Hito({ ...datosValidos, fecha: fechaFija });

            expect(hito.fecha).toBe(fechaFija);
        })

        it("convierte a Date una fecha que llega como texto", () => {

            const hito = new Hito({ ...datosValidos, fecha: "2026-03-15" });

            expect(hito.fecha).toBeInstanceOf(Date);
            expect(hito.fecha.toISOString()).toBe("2026-03-15T00:00:00.000Z");
        })

        it("error si la fecha no es válida", () => {

            expect(() => new Hito({ ...datosValidos, fecha: "no-es-una-fecha" })).toThrow("La fecha del hito no es válida");

            expect(() => new Hito({ ...datosValidos, fecha: null })).toThrow("La fecha del hito no es válida");

            expect(() => new Hito({ ...datosValidos, fecha: 12345 })).toThrow("La fecha del hito no es válida");
        })

    })

    describe("actualizar", () => {

        it("reemplaza descripcion y porcentajeConcrecion cuando son válidos", () => {

            const hito = new Hito(datosValidos);

            hito.actualizar({ descripcion: "Avance mayor", porcentajeConcrecion: 60 });

            expect(hito.descripcion).toBe("Avance mayor");
            expect(hito.porcentajeConcrecion).toBe(60);
        })

        it("lanza error si el nuevo porcentaje es inválido", () => {

            const hito = new Hito(datosValidos);

            expect(() => hito.actualizar({ descripcion: "Avance mayor", porcentajeConcrecion: 200 }))
                .toThrow("El porcentaje de concreción debe ser un número entero entre 0 y 100");
        })

        it("reemplaza la fecha si se provee y la conserva si no", () => {

            const hito = new Hito({ ...datosValidos, fecha: new Date("2026-01-01") });

            hito.actualizar({ descripcion: "Avance mayor", porcentajeConcrecion: 60 });
            expect(hito.fecha.toISOString()).toBe("2026-01-01T00:00:00.000Z");

            hito.actualizar({ descripcion: "Avance mayor", porcentajeConcrecion: 60, fecha: "2026-02-01" });
            expect(hito.fecha.toISOString()).toBe("2026-02-01T00:00:00.000Z");
        })

        it("no modifica nada si la nueva fecha es inválida", () => {

            const hito = new Hito(datosValidos);

            expect(() => hito.actualizar({ descripcion: "Otra", porcentajeConcrecion: 90, fecha: "no-es-una-fecha" }))
                .toThrow("La fecha del hito no es válida");
            expect(hito.descripcion).toBe(datosValidos.descripcion);
            expect(hito.porcentajeConcrecion).toBe(datosValidos.porcentajeConcrecion);
        })

    })

})

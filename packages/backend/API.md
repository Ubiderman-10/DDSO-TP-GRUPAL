# Documentación de la API REST

Backend construido con **Express.js**. Todas las rutas devuelven y aceptan `application/json`.

## Base URL

- En desarrollo: `http://localhost:<SERVER_PORT>` (`SERVER_PORT` se define en `packages/backend/.env`; ver `.env.example`, por defecto `8000`) 
- Desplegado en Render: `https://<nombre-del-servicio>.onrender.com`.

La documentación interactiva (Swagger) está en `/api-docs`.

## Convenciones generales
- Los cuerpos de las peticiones (`body`) se envían como JSON (`Content-Type: application/json`).
- Todas las entidades se persisten en MongoDB y sus `id` son ids de Mongo (24 caracteres hexadecimales). Las habilidades también se identifican por su `codigo`.
- Los errores de todos los recursos tienen el formato
  ```json
  { "status": "fail", "message": "mensaje descriptivo", "timestamp": "2026-10-15T12:00:00.000Z" }
  ```
  (`status` es `fail` para errores del cliente y `error` para errores del servidor).
- Códigos habituales:
  - `400` petición inválida (por ejemplo, campos no permitidos, o un id con formato inválido).
  - `403` quien opera no es el colectivo dueño del proyecto, o no hay un colectivo con sesión iniciada.
  - `404` recurso inexistente.
  - `409` conflicto con el estado actual del recurso (por ejemplo, un proyecto cerrado o un dato repetido).
  - `422` dato que no cumple las reglas del dominio.
- **Titularidad:** las operaciones que crean, modifican o eliminan proyectos, perfiles e hitos las puede hacer solo el colectivo dueño del proyecto. El colectivo que opera sale de la sesión iniciada, nunca del body ni de la URL. Las consultas (`GET`) son públicas. Un colectivo que no es el dueño recibe `403` antes que cualquier otro error de estado (por ejemplo, no se entera de si el proyecto está cerrado).
- **Baja lógica:** las eliminaciones (`DELETE`) de proyectos, perfiles e hitos no borran el documento: lo marcan con `eliminado: true`. Lo eliminado no aparece en ninguna consulta, y eliminar algo ya eliminado responde `404`. El campo `eliminado` no se expone en las respuestas.
- **Paginación:** los listados de colectivos (`GET /colectivos`) y de proyectos (`GET /proyectos`) están paginados. Aceptan los parámetros de consulta `page` (número de página, por defecto `1`) y `limit` (cantidad por página, por defecto `10`), ambos enteros positivos (si no, responden `400`), y devuelven:
  ```json
  {
    "items": [],
    "total": 25,
    "page": 1,
    "pageSize": 10,
    "totalPages": 3
  }
  ```

---

## Índice

- [Salud del servicio](#salud-del-servicio)
- [Colectivos](#colectivos)
- [Notificaciones RSS](#notificaciones-rss)
- [Proyectos](#proyectos)
- [Perfiles](#perfiles)
- [Hitos](#hitos)
- [Personas Colaboradoras](#personas-colaboradoras)
- [Habilidades](#habilidades)
- [Estadísticas](#estadísticas)
- [Modelos y valores permitidos](#modelos-y-valores-permitidos)

---

## Salud del servicio

### `GET /hello`

Endpoint de prueba.

**Respuesta `200`**
```json
{ "message": "hello world" }
```

### `GET /health`

Chequeo de estado del servicio.

**Respuesta `200`**
```json
{ "status": "ok", "uptime": 12.345 }
```

---

## Colectivos

Recurso base: `/colectivos`

**Representación de un colectivo**
```json
{
  "id": "665f1c2e8f1b2c0012345678",
  "nombre": "Comedor Los Pinos",
  "descripcion": "Comedor comunitario del barrio",
  "tipo": { "nombre": "ONG" },
  "pais": { "nombre": "Argentina" },
  "provincia": { "nombre": "Buenos Aires" },
  "ciudad": "La Matanza",
  "proyectos": []
}
```

`pais`, `provincia` y `ciudad` son opcionales y pueden ser `null`.

### `POST /colectivos`

Crea un colectivo.

**Body**
| Campo         | Tipo   | Requerido | Descripción                                                               |
|---------------|--------|-----------|---------------------------------------------------------------------------|
| `nombre`      | string | Sí        | Nombre del colectivo.                                                     |
| `descripcion` | string | Sí        | Descripción del colectivo.                                                |
| `tipo`        | string | Sí        | Uno de los [tipos de colectivo permitidos](#tipodecolectivo).             |
| `pais`        | string | No        | Nombre del país. Si se envía, no puede estar vacío.                       |
| `provincia`   | string | No        | Nombre de la provincia. Si se envía, no puede estar vacía.                |
| `ciudad`      | string | No        | Ciudad o barrio, en texto libre. Si se envía, no puede estar vacía.       |

**Ejemplo de request**
```json
{
  "nombre": "Comedor Los Pinos",
  "descripcion": "Comedor comunitario del barrio",
  "tipo": "ONG",
  "pais": "Argentina",
  "provincia": "Buenos Aires",
  "ciudad": "La Matanza"
}
```

**Respuestas**
- `201` — colectivo creado (incluye `id`).
- `400` — falta `nombre`, `descripcion` o `tipo`; el `tipo` no es válido; o `pais`, `provincia` o `ciudad` se enviaron vacíos o con un valor que no es un texto.

### `GET /colectivos`

Lista los colectivos, paginados (ver [Paginación](#convenciones-generales)).

**Parámetros de consulta**: `page` y `limit` (opcionales).

**Respuestas**
- `200` — página de colectivos: `{ items, total, page, pageSize, totalPages }`.
- `400` — `page` o `limit` no son enteros positivos.

### `GET /colectivos/:id`

Obtiene un colectivo por `id`.

**Respuestas**
- `200` — colectivo encontrado.
- `404` — no existe un colectivo con ese `id`.

### `POST /colectivos/:id/notificaciones`

Envía una notificación interna a una persona colaboradora interesada en un perfil y, opcionalmente, la replica por sus medios de contacto externos (Email, WhatsApp, SMS).

> **Regla de negocio:** La persona destinataria debe haber aceptado la mensajería interna (`aceptaMensajeriaInterna: true`), de lo contrario el envío será rechazado con error `400`.

**Body**
| Campo                        | Tipo    | Requerido | Descripción                                                                          |
|------------------------------|---------|-----------|--------------------------------------------------------------------------------------|
| `personaColaboradoraId`      | string  | Sí        | ID de la persona colaboradora destinataria.                                          |
| `perfilId`                   | string  | Sí        | ID del perfil del proyecto por el cual se la contacta.                               |
| `contenido`                  | string  | Sí        | Texto del mensaje / propuesta de colaboración.                                       |
| `notificarPorMediosExternos` | boolean | No        | Si es true, replica el mensaje a los medios de contacto registrados de la persona.   |

La réplica externa se intenta medio por medio: en `mediosExternosUtilizados` figuran solo los canales por los que el mensaje se envió. Si un medio falla, o la persona no tiene ninguno cargado, la notificación interna se guarda igual.

> **Envío externo simulado:** los canales externos (Email, WhatsApp y SMS) están **simulados**. La plataforma arma y registra el envío, pero todavía no se conecta con un proveedor real, así que el mensaje no llega al medio de contacto de la persona. `mediosExternosUtilizados` indica los canales por los que se simuló el envío. El notificador (`services/notificaciones/NotificadorExterno.js`) está aislado para poder reemplazar cada canal por un proveedor real (SMTP, Twilio, etc.) sin cambiar el resto del sistema.

**Ejemplo de request**
```json
{
  "personaColaboradoraId": "665f1c2e8f1b2c0012345678",
  "perfilId": "665f1c2e8f1b2c0012345679",
  "contenido": "Hola Lucía! Nos encantó tu experiencia y te invitamos a sumarte a nuestro proyecto.",
  "notificarPorMediosExternos": true
}
```

**Respuestas**
- `201` — notificación enviada y registrada con éxito. Devuelve la notificación creada:
  ```json
  {
    "id": "670da41c8f1b2c0012345680",
    "fecha": "2026-10-14T19:30:00.000Z",
    "contenido": "Hola Lucía!...",
    "colectivoId": "665f1c2e8f1b2c0012345600",
    "colectivoNombre": "Colectivo Semillas",
    "personaColaboradoraId": "665f1c2e8f1b2c0012345678",
    "perfilId": "665f1c2e8f1b2c0012345679",
    "perfilNombre": "Desarrollo Frontend",
    "mediosExternosUtilizados": [
      { "tipo": "Email" }
    ]
  }
  ```
  Los medios de contacto son internos: la notificación informa solo el `tipo` del canal utilizado, nunca el email ni el teléfono.
- `400` — faltan campos obligatorios o la persona colaboradora no acepta mensajería interna.
- `404` — no existe el colectivo, la persona colaboradora o el perfil.

### `GET /colectivos/:id/notificaciones`

Obtiene la lista de notificaciones enviadas por la organización / colectivo, de la más reciente a la más antigua. Cada una tiene la misma forma que la devuelta por `POST /colectivos/:id/notificaciones`.

**Respuestas**
- `200` — array de notificaciones enviadas.
- `404` — no existe el colectivo con ese `id`.

### `GET /colectivos/proyectos/:proyectoId/perfiles/:perfilId/colaboradores`

Busca y lista todas las personas colaboradoras compatibles con las habilidades requeridas del perfil de un proyecto: las que tienen todas ellas, ordenadas por afinidad (primero las que coinciden en más habilidades opcionales del perfil).

> **Privacidad:** La respuesta incluye los datos públicos y profesionales de la persona colaboradora, omitiendo sus medios de contacto privados.

**Respuestas**
- `200` — array de personas colaboradoras candidatas (vacío si ninguna encaja):
  ```json
  [
    {
      "id": "665f1c2e8f1b2c0012345678",
      "nombreFantasia": "zorro_plateado",
      "nombre": "Ana",
      "apellido": "Gómez",
      "pronombres": ["ella"],
      "presentacion": "Desarrolladora web.",
      "aceptaMensajeriaInterna": true,
      "habilidades": [
        { "codigo": "desarrollo_web_react", "titulo": "Desarrollo Web React", "descripcion": "..." }
      ]
    }
  ]
  ```
- `400` — algún id no tiene formato válido.
- `404` — no existe el proyecto, o el perfil no pertenece a ese proyecto.

### `GET /colectivos/:colectivoId/linea-de-tiempo`

Historial público del colectivo (no necesita sesión), del evento más reciente al más antiguo: los proyectos que creó, los logros (hitos) que cargó y sus colaboraciones.

> **Privacidad:** de una colaboración nunca se informa quién es la persona colaboradora, sea anónima o no. Solo se dice el perfil, el proyecto, cuándo empezó, cuándo terminó y quién la cerró.

Una colaboración es una postulación aceptada: da un evento `COLABORACION_ACEPTADA` en la fecha de aceptación. Si después se dio de baja, da además un evento `COLABORACION_CERRADA` en la fecha de la baja. Una postulación que se retiró estando pendiente no cuenta: nunca llegó a colaborar, igual que las rechazadas.

**Respuestas**
- `200` — línea de tiempo:
  ```json
  {
    "colectivoId": "665f1c2e8f1b2c0012345678",
    "colectivoNombre": "Red Solidaria Sur",
    "eventos": [
      { "tipo": "COLABORACION_CERRADA", "fecha": "2026-06-01T15:00:00.000Z", "proyectoId": "...", "proyectoTitulo": "Mapa de comedores comunitarios", "perfilNombre": "Tester", "origenBaja": "Persona colaboradora" },
      { "tipo": "COLABORACION_ACEPTADA", "fecha": "2026-05-20T14:00:00.000Z", "proyectoId": "...", "proyectoTitulo": "Mapa de comedores comunitarios", "perfilNombre": "Tester" },
      { "tipo": "LOGRO", "fecha": "2026-05-10T00:00:00.000Z", "proyectoId": "...", "proyectoTitulo": "Mapa de comedores comunitarios", "descripcion": "Primera versión publicada", "porcentajeConcrecion": 55 },
      { "tipo": "PROYECTO_CREADO", "fecha": "2026-03-01T00:00:00.000Z", "proyectoId": "...", "proyectoTitulo": "Mapa de comedores comunitarios" }
    ]
  }
  ```
  `tipo` es `PROYECTO_CREADO`, `LOGRO`, `COLABORACION_ACEPTADA` o `COLABORACION_CERRADA`. `origenBaja` es `Colectivo` o `Persona colaboradora`. Un colectivo sin proyectos devuelve `eventos: []`.
- `404` — no existe un colectivo con ese `id`.

---

## Notificaciones RSS

### `GET /rss` (alias `GET /rss/feed.xml`)

Feed RSS 2.0 público (no necesita sesión) con las novedades de la plataforma: los colectivos y proyectos más recientes, del más nuevo al más antiguo, hasta 30 novedades.

**Respuesta `200`** — `Content-Type: application/rss+xml; charset=utf-8`
```xml
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Código a Voluntad - Colectivos y Proyectos</title>
    <link>https://frontend.ejemplo.org</link>
    <atom:link href="https://api.ejemplo.org/rss" rel="self" type="application/rss+xml" />
    <item>
      <title>Nuevo proyecto: Mapa de comedores comunitarios (Red Solidaria Sur)</title>
      <link>https://frontend.ejemplo.org/proyectos/665f1c2e8f1b2c0012345678</link>
      <category>Proyecto</category>
      <pubDate>Sun, 01 Mar 2026 12:00:00 GMT</pubDate>
      <guid isPermaLink="false">proyecto-665f1c2e8f1b2c0012345678</guid>
    </item>
    <item>
      <title>Nuevo colectivo: Red Solidaria Sur [Asamblea]</title>
      <link>https://frontend.ejemplo.org/colectivos/665f1c2e8f1b2c0012345679/linea-de-tiempo</link>
      <category>Colectivo</category>
      ...
    </item>
  </channel>
</rss>
```

- Cada proyecto enlaza a su página (`/proyectos/:id`) y cada colectivo a su línea de tiempo pública (`/colectivos/:id/linea-de-tiempo`).
- No se informan los proyectos eliminados.
- Los enlaces de las novedades apuntan al frontend: se toma el primer valor de `ALLOWED_ORIGINS` (si existiera `FRONTEND_URL`, tiene prioridad). Sin ninguna de las dos, apuntan a la propia API.
- La dirección que el feed anuncia de sí mismo (`atom:link rel="self"`) es siempre la de la API.
- Los caracteres que XML no admite se descartan del texto, para que un título con caracteres de control no invalide el feed completo.

---

## Proyectos

Recurso base: `/proyectos`

**Representación de un proyecto**
```json
{
  "id": "665f1c2e8f1b2c0012345600",
  "titulo": "Reparación del salón comunitario",
  "descripcion": "Se necesita ayuda para reparar el techo",
  "colectivoId": "665f1c2e8f1b2c0012345678",
  "colectivoNombre": "Comedor Los Pinos",
  "estado": "Publicado",
  "fechaAlta": "2026-10-15T12:00:00.000Z",
  "fechaCierre": null,
  "fechaCierreProgramada": null,
  "busquedaAbierta": false,
  "busquedaAbiertaHasta": null,
  "aceptaPostulaciones": false,
  "enlaceSistemaEnFuncionamiento": null,
  "enlaceCodigoFuente": null,
  "perfiles": [],
  "hitos": []
}
```

`busquedaAbierta` indica si el proyecto busca colaboraciones (un proyecto nuevo arranca con la búsqueda cerrada) y `busquedaAbiertaHasta`, hasta cuándo (`null`: sin fecha límite). `aceptaPostulaciones` se calcula en cada consulta: es `true` solo si el proyecto no está cerrado, la búsqueda está abierta, la fecha límite no pasó y la fecha de cierre automático no se cumplió.

`fechaCierreProgramada` es la fecha en la que el proyecto se cierra solo (`null`: no hay cierre programado). Cuando se cumple, el cierre automático hace lo mismo que `PATCH /proyectos/:proyectoId/cerrarProyecto`: pasa a `Cerrado`, cierra la búsqueda, rechaza las postulaciones pendientes y ya no se pueden crear ni aceptar postulaciones. Las colaboraciones ya aceptadas se conservan. Un planificador interno revisa cada minuto (`CIERRE_AUTOMATICO_INTERVALO_MS` lo cambia) y también corre al arrancar el servidor; desde el momento exacto de la fecha, el proyecto ya rechaza postulaciones aunque el planificador todavía no haya pasado. Al cerrarse, `fechaCierreProgramada` vuelve a `null` y `fechaCierre` queda con el momento real del cierre.

`perfiles` e `hitos` tienen la forma descrita en [Perfiles](#perfiles) e [Hitos](#hitos).

### `POST /proyectos`

Crea un proyecto a nombre del colectivo que tiene la sesión iniciada.

**Body**
| Campo                           | Tipo   | Requerido | Descripción                                   |
|---------------------------------|--------|-----------|-----------------------------------------------|
| `titulo`                        | string | Sí        | Título del proyecto.                          |
| `descripcion`                   | string | Sí        | Descripción del proyecto.                     |
| `enlaceSistemaEnFuncionamiento` | string | No        | URL http/https del sistema en funcionamiento. |
| `enlaceCodigoFuente`            | string | No        | URL http/https del código fuente.             |
| `busquedaAbierta`               | boolean | No       | Si el proyecto busca colaboraciones. Por defecto `false`. |
| `busquedaAbiertaHasta`          | string | No        | Fecha límite de la búsqueda. Solo con `busquedaAbierta: true`; si no, `422`. |
| `fechaCierreProgramada`         | string | No        | Fecha de cierre automático. Tiene que ser posterior al momento actual; si no, `422`. |

Los perfiles (habilidades, compromiso y modalidad) no se envían acá: se cargan después con `POST /proyectos/:proyectoId/perfiles`.

**Ejemplo de request**
```json
{
  "titulo": "Reparación del salón comunitario",
  "descripcion": "Se necesita ayuda para reparar el techo"
}
```

**Respuestas**
- `201` — proyecto creado (incluye `id`, `estado: "Publicado"`, `fechaAlta`, `perfiles: []` y `hitos: []`).
- `400` — el cuerpo es inválido o incluye campos no permitidos.
- `403` — no hay un colectivo con sesión iniciada.
- `422` — falta el título o la descripción, o un enlace no es una URL http o https válida.

### `GET /proyectos`

Lista los proyectos, paginados (ver [Paginación](#convenciones-generales)).

**Parámetros de consulta**: `page` y `limit` (opcionales).

**Respuestas**
- `200` — página de proyectos: `{ items, total, page, pageSize, totalPages }`.
- `400` — `page` o `limit` no son enteros positivos.

### `GET /proyectos/:proyectoId`

Obtiene un proyecto por `id`, con sus perfiles e hitos. Es la información de la página del proyecto: incluye `porcentajeFinalizado` (el mayor porcentaje de avance entre los hitos, `0` si no tiene) y, en cada perfil, `ocupantes` (las colaboraciones aceptadas). Una colaboración anónima figura como `{ "anonima": true }` y no dice quién la hace; las demás traen `personaColaboradoraId` y `nombre`.

**Respuestas**
- `200` — proyecto encontrado.
- `400` — el `proyectoId` no tiene formato válido.
- `404` — no existe un proyecto con ese `id`.

### `PATCH /proyectos/:proyectoId`

Modifica los datos del proyecto. Solo hace falta enviar los campos que cambian.

**Body**
| Campo                           | Tipo   | Descripción                                   |
|---------------------------------|--------|-----------------------------------------------|
| `titulo`                        | string | Nuevo título.                                 |
| `descripcion`                   | string | Nueva descripción.                            |
| `enlaceSistemaEnFuncionamiento` | string | URL http/https del sistema en funcionamiento. |
| `enlaceCodigoFuente`            | string | URL http/https del código fuente.             |
| `busquedaAbierta`               | boolean | Abre o cierra la búsqueda. Al cerrarla sin indicar fecha, se descarta la fecha límite anterior. |
| `busquedaAbiertaHasta`          | string o `null` | Fecha límite de la búsqueda; `null` la borra. Solo con la búsqueda abierta, si no `422`. |
| `fechaCierreProgramada`         | string o `null` | Fecha de cierre automático; `null` la borra. Tiene que ser posterior al momento actual (`422`). Programarla en un proyecto cerrado responde `409`. |

Abrir la búsqueda de un proyecto cerrado responde `409`.

**Respuestas**
- `200` — proyecto actualizado.
- `400` — el body incluye campos no permitidos, o el `proyectoId` no tiene formato válido.
- `403` — quien opera no es el colectivo dueño del proyecto, o no hay un colectivo con sesión iniciada.
- `404` — no existe el proyecto.
- `422` — algún dato no es válido (texto vacío, o un enlace que no es una URL http o https).

### `DELETE /proyectos/:proyectoId`

Da de baja el proyecto y sus perfiles (**baja lógica**: se marcan como eliminados, dejan de verse en cualquier consulta y se conservan en la base). Las postulaciones pendientes pasan a Rechazada; las aceptadas se conservan como historial.

**Respuestas**
- `204` — proyecto dado de baja (sin cuerpo).
- `400` — el `proyectoId` no tiene formato válido.
- `403` — quien opera no es el colectivo dueño del proyecto, o no hay un colectivo con sesión iniciada.
- `404` — no existe el proyecto, o ya estaba dado de baja.

### `GET /proyectos/compatibles/:personaColaboradoraId`

Busca los proyectos que encajan con las habilidades de una persona colaboradora: los proyectos que **hoy reciben postulaciones** (publicados, con la búsqueda abierta y la fecha límite sin vencer) y que tienen al menos un perfil cuyas habilidades requeridas la persona posee en su totalidad. Se ordenan por afinidad: primero los de perfiles con más habilidades opcionales en común con la persona. Se dejan afuera los proyectos cerrados, eliminados, sin la búsqueda abierta o con la búsqueda vencida.

> **Privacidad:** el resultado es un resumen del proyecto y no incluye datos de otras personas.

**Respuestas**
- `200` — array de proyectos (vacío si ninguno encaja). Cada uno incluye los perfiles a los que la persona puede aportar:
  ```json
  [
    {
      "id": "665f1c2e8f1b2c0012345600",
      "titulo": "Huertas Abiertas",
      "descripcion": "Plataforma para las huertas comunitarias",
      "colectivoId": "665f1c2e8f1b2c0012345678",
      "colectivoNombre": "Colectivo Semillas",
      "fechaAlta": "2026-10-15T20:55:14.940Z",
      "busquedaAbiertaHasta": null,
      "enlaceSistemaEnFuncionamiento": null,
      "enlaceCodigoFuente": null,
      "perfilesCompatibles": [
        {
          "id": "665f1c2e8f1b2c0012345679",
          "nombre": "Frontend",
          "descripcion": "Interfaz web",
          "unidadCompromiso": "Horas mensuales",
          "cantidadHoras": 5,
          "modalidadesColaboracion": ["Gratuita"],
          "habilidadesRequeridas": [
            { "titulo": "Desarrollo Web React", "codigo": "desarrollo_web_react", "descripcion": "Uso de React" }
          ],
          "habilidadesOpcionales": [],
          "limiteColaboraciones": null
        }
      ]
    }
  ]
  ```
- `400` — el `personaColaboradoraId` no tiene formato válido.
- `404` — no existe una persona colaboradora con ese `personaColaboradoraId`.

### `PATCH /proyectos/:proyectoId/cerrarProyecto`

Cierra un proyecto (pasa a estado `Cerrado` y fija `fechaCierre`). Un proyecto cerrado no acepta nuevas colaboraciones, y sus perfiles e hitos pasan a ser de solo lectura. Las postulaciones que seguían pendientes pasan a Rechazada.

**Respuestas**
- `200` — proyecto cerrado.
- `400` — el `proyectoId` no tiene formato válido.
- `403` — quien opera no es el colectivo dueño del proyecto, o no hay un colectivo con sesión iniciada.
- `404` — no existe un proyecto con ese `proyectoId`.
- `409` — el proyecto ya estaba cerrado.

---

## Perfiles

Recurso base: `/proyectos/:proyectoId/perfiles`

Cada perfil indica un rol que necesita el proyecto, con sus habilidades requeridas y opcionales, el compromiso esperado y la modalidad de colaboración. Los perfiles se persisten en MongoDB (colección propia) y su `id` es el id de Mongo.

Un proyecto cerrado es de solo lectura: crear, modificar o eliminar un perfil responde `409`.

**Representación de un perfil**
```json
{
  "id": "665f1c2e8f1b2c0012345679",
  "nombre": "Tester",
  "descripcion": "Testing E2E de la plataforma",
  "unidadCompromiso": "Horas mensuales",
  "cantidadHoras": 5,
  "modalidadesColaboracion": ["Gratuita"],
  "limiteColaboraciones": null,
  "habilidadesRequeridas": [
    { "codigo": "testing_e2e_con_cypress", "titulo": "Testing E2E con Cypress", "descripcion": "..." }
  ],
  "habilidadesOpcionales": [
    { "codigo": "uso_de_soap_ui", "titulo": "Uso de Soap UI", "descripcion": "..." }
  ]
}
```

`limiteColaboraciones` es la cantidad de colaboraciones que se necesitan para el perfil (`null`: sin límite). Las postulaciones del perfil no forman parte de esta representación.

### `GET /proyectos/:proyectoId/perfiles`

Lista los perfiles del proyecto.

**Respuestas**
- `200` — array de perfiles (vacío si el proyecto todavía no tiene).
- `400` — el `proyectoId` no tiene formato válido.
- `404` — no existe un proyecto con ese `proyectoId`.

### `GET /proyectos/:proyectoId/perfiles/:perfilId`

Obtiene un perfil del proyecto por `id`.

**Respuestas**
- `200` — perfil encontrado.
- `400` — algún id no tiene formato válido.
- `404` — no existe el proyecto, o el perfil no pertenece a ese proyecto.

### `POST /proyectos/:proyectoId/perfiles`

Crea un perfil en el proyecto. Las habilidades se indican por su código y deben existir.

**Body**
| Campo                     | Tipo     | Requerido | Descripción                                                                       |
|---------------------------|----------|-----------|-----------------------------------------------------------------------------------|
| `nombre`                  | string   | Sí        | Nombre del perfil.                                                                |
| `descripcion`             | string   | Sí        | Descripción del perfil requerido.                                                 |
| `unidadCompromiso`        | string   | Sí        | Uno de los valores de [`UnidadCompromiso`](#unidadcompromiso).                    |
| `cantidadHoras`           | number   | Sí        | Entero mayor o igual a 1.                                                         |
| `modalidadesColaboracion` | string[] | Sí        | Al menos uno de los valores de [`ModalidadColaboracion`](#modalidadcolaboracion). |
| `habilidadesRequeridas`   | string[] | Sí        | Al menos un código de [habilidad](#habilidades) existente.                        |
| `habilidadesOpcionales`   | string[] | No        | Cero o más códigos de habilidad existentes. Por defecto, lista vacía.             |
| `limiteColaboraciones`    | number   | No        | Entero mayor o igual a 1. Sin valor, el perfil no tiene límite.                   |

**Respuestas**
- `201` — perfil creado (incluye `id`).
- `400` — el body incluye campos no permitidos, o el `proyectoId` no tiene formato válido.
- `403` — quien opera no es el colectivo dueño del proyecto, o no hay un colectivo con sesión iniciada.
- `404` — no existe el proyecto, o alguna de las habilidades indicadas.
- `409` — el proyecto está cerrado.
- `422` — algún dato no es válido: nombre o descripción vacíos, unidad o modalidad fuera de lo permitido, horas o límite de colaboraciones que no son un entero positivo, sin habilidades requeridas, o habilidades que no vienen como lista de códigos.

### `PATCH /proyectos/:proyectoId/perfiles/:perfilId`

Modifica un perfil. Solo hace falta enviar los campos que cambian: los demás conservan su valor actual. El `limiteColaboraciones` no puede quedar por debajo de las colaboraciones que el perfil ya aceptó (`409`); igual a esa cantidad sí, y `null` lo quita.

**Body** (todos opcionales, mismas reglas que al crear)
| Campo                     | Tipo     | Descripción |
|---------------------------|----------|----------------------------------------------------------------------------------------------------|
| `nombre`                  | string   | Nuevo nombre del perfil.                                                                           |
| `descripcion`             | string   | Nueva descripción.                                                                                 |
| `unidadCompromiso`        | string   | Uno de los valores de [`UnidadCompromiso`](#unidadcompromiso).                                     |
| `cantidadHoras`           | number   | Entero mayor o igual a 1.                                                                          |
| `modalidadesColaboracion` | string[] | Al menos uno de los valores de [`ModalidadColaboracion`](#modalidadcolaboracion). Reemplaza la lista actual. |
| `habilidadesRequeridas`   | string[] | Al menos un código de habilidad existente. Reemplaza la lista actual.                              |
| `habilidadesOpcionales`   | string[] | Códigos de habilidad existentes. Reemplaza la lista actual.                                        |

**Respuestas**
- `200` — perfil actualizado.
- `400` — el body incluye campos no permitidos, o algún id no tiene formato válido.
- `403` — quien opera no es el colectivo dueño del proyecto, o no hay un colectivo con sesión iniciada.
- `404` — no existe el proyecto, el perfil, o alguna de las habilidades indicadas.
- `409` — el proyecto está cerrado.
- `422` — algún dato no es válido (mismas reglas que al crear).

### `DELETE /proyectos/:proyectoId/perfiles/:perfilId`

Da de baja un perfil del proyecto (baja lógica: deja de verse en cualquier consulta).

**Respuestas**
- `204` — perfil eliminado (sin cuerpo).
- `400` — algún id no tiene formato válido.
- `403` — quien opera no es el colectivo dueño del proyecto, o no hay un colectivo con sesión iniciada.
- `404` — no existe el proyecto, o el perfil no pertenece a ese proyecto.
- `409` — el proyecto está cerrado.

---

## Hitos

Recurso base: `/proyectos/:proyectoId/hitos`

Los hitos (logros) dan trazabilidad al avance de un proyecto: cada uno registra un porcentaje de concreción y una fecha. Se guardan embebidos en el proyecto y su `id` es el id de Mongo del subdocumento.

Un proyecto cerrado es de solo lectura: crear, modificar o eliminar un hito responde `409`.

**Representación de un hito**
```json
{
  "id": "665f1c2e8f1b2c001234567a",
  "descripcion": "Primer prototipo funcionando",
  "porcentajeConcrecion": 30,
  "fecha": "2026-10-15T12:00:00.000Z"
}
```

### `GET /proyectos/:proyectoId/hitos`

Lista los hitos del proyecto, ordenados por fecha.

**Respuestas**
- `200` — array de hitos (vacío si el proyecto todavía no tiene).
- `400` — el `proyectoId` no tiene formato válido.
- `404` — no existe un proyecto con ese `proyectoId`.

### `GET /proyectos/:proyectoId/hitos/:hitoId`

Obtiene un hito del proyecto por `id`.

**Respuestas**
- `200` — hito encontrado.
- `400` — algún id no tiene formato válido.
- `404` — no existe el proyecto, o el hito no pertenece a ese proyecto.

### `POST /proyectos/:proyectoId/hitos`

Carga un hito en el proyecto.

**Body**
| Campo                  | Tipo   | Requerido | Descripción                                                    |
|------------------------|--------|-----------|----------------------------------------------------------------|
| `descripcion`          | string | Sí        | Descripción del logro.                                         |
| `porcentajeConcrecion` | number | Sí        | Entero entre 0 y 100.                                          |
| `fecha`                | string | No        | Fecha en formato ISO. Si no se indica, se usa la fecha actual. |

**Respuestas**
- `201` — hito creado (incluye `id`).
- `400` — el body incluye campos no permitidos, o el `proyectoId` no tiene formato válido.
- `403` — quien opera no es el colectivo dueño del proyecto, o no hay un colectivo con sesión iniciada.
- `404` — no existe el proyecto.
- `409` — el proyecto está cerrado.
- `422` — la descripción está vacía, el porcentaje no es un entero entre 0 y 100, o la fecha no es válida.

### `PATCH /proyectos/:proyectoId/hitos/:hitoId`

Modifica un hito. Solo hace falta enviar los campos que cambian: los demás conservan su valor actual.

**Body** (todos opcionales, mismas reglas que al crear)
| Campo                  | Tipo   | Descripción                  |
|------------------------|--------|------------------------------|
| `descripcion`          | string | Nueva descripción del logro. |
| `porcentajeConcrecion` | number | Entero entre 0 y 100.        |
| `fecha`                | string | Fecha en formato ISO.        |

**Respuestas**
- `200` — hito actualizado.
- `400` — el body incluye campos no permitidos, o algún id no tiene formato válido.
- `403` — quien opera no es el colectivo dueño del proyecto, o no hay un colectivo con sesión iniciada.
- `404` — no existe el proyecto o el hito.
- `409` — el proyecto está cerrado.
- `422` — la descripción está vacía, el porcentaje no es un entero entre 0 y 100, o la fecha no es válida.

### `DELETE /proyectos/:proyectoId/hitos/:hitoId`

Da de baja un hito del proyecto (baja lógica: deja de verse en el proyecto y en su lista de hitos).

**Respuestas**
- `204` — hito eliminado (sin cuerpo).
- `400` — algún id no tiene formato válido.
- `403` — quien opera no es el colectivo dueño del proyecto, o no hay un colectivo con sesión iniciada.
- `404` — no existe el proyecto, o el hito no pertenece a ese proyecto.
- `409` — el proyecto está cerrado.

---

## Personas Colaboradoras

Recurso base: `/personas-colaboradoras`

Las personas colaboradoras se persisten en MongoDB (colección `personas_colaboradoras`). Su `id` es el id de Mongo (24 caracteres hexadecimales) y las habilidades se devuelven completas (`codigo`, `titulo`, `descripcion`).

**Representación de una persona**
```json
{
  "id": "665f1c2e8f1b2c0012345678",
  "nombreFantasia": "zorro_plateado",
  "nombre": "Ana",
  "apellido": "Gómez",
  "pronombres": ["ella"],
  "presentacion": "Desarrolladora web.",
  "aceptaMensajeriaInterna": true,
  "cuentas": [{ "nombreUsuario": "ana-gomez", "tipo": "GitHub" }],
  "habilidades": [{ "codigo": "desarrollo_web_react", "titulo": "Desarrollo Web React", "descripcion": "..." }]
}
```

Los medios de contacto (email, WhatsApp, SMS) tampoco forman parte de la representación: quedan registrados solo de forma interna y la API no los devuelve.

### `POST /personas-colaboradoras`

Crea una persona colaboradora.

**Body**
| Campo                     | Tipo     | Requerido | Descripción |
|---------------------------|----------|-----------|-----------------------------------------------------------------------------------------|
| `nombreFantasia`          | string   | Sí*       | Nombre de fantasía. Permite mantenerse anónima.                                         |
| `nombre`                  | string   | Sí*       | Nombre de la persona. Debe ir junto con `apellido`.                                     |
| `apellido`                | string   | Sí*       | Apellido de la persona. Debe ir junto con `nombre`.                                     |
| `cuentas`                 | object[] | Sí*       | Lista de `{ nombreUsuario, tipo }`, con `tipo` `GitHub` o `GitLab`.                     |
| `pronombres`              | string[] | No        | Pronombres de la persona.                                                               |
| `presentacion`            | string   | No        | Texto de presentación.                                                                  |
| `mediosDeContacto`        | object[] | No        | Lista de `{ tipo, valor }` (ver [`TipoMedioContacto`](#tipomediocontacto)). Cero o más. |
| `aceptaMensajeriaInterna` | boolean  | No        | Si desea ser contactada por la mensajería interna de la plataforma. Por defecto `false`.|

\* Hay que indicar al menos una forma de identificarse: `nombreFantasia`, una cuenta, o `nombre` y `apellido` juntos.

**Respuestas**
- `201` — persona creada (incluye `id`).
- `400` — no se indicó ninguna forma de identificarse, falta `apellido` junto con `nombre`, alguna cuenta o medio de contacto es inválido.
- `409` — se repite un medio de contacto dentro de la lista.

### `GET /personas-colaboradoras`

Lista todas las personas colaboradoras (sin paginar).

**Respuesta `200`**: array de personas.

### `GET /personas-colaboradoras/:id`

Obtiene una persona colaboradora por `id`.

**Respuestas**
- `200` — persona encontrada.
- `404` — no existe una persona con ese `id` (también si el `id` no tiene formato válido).

### `POST /personas-colaboradoras/:id/medios-de-contacto`

Registra un medio de contacto de forma interna para la persona. No se muestra de forma pública.

**Body**
| Campo   | Tipo   | Requerido | Descripción                                                                                        |
|---------|--------|-----------|----------------------------------------------------------------------------------------------------|
| `tipo`  | string | Sí        | Alguno de los valores de [`TipoMedioContacto`](#tipomediocontacto).                                |
| `valor` | string | Sí        | Email válido, o número de teléfono (entre 8 y 15 dígitos, con `+`, espacios o guiones opcionales). |

**Respuestas**
- `201` — medio registrado. Devuelve `{ "tipo": "SMS", "valor": "1144445555" }`.
- `400` — faltan `tipo` o `valor`, el tipo no es válido, o el valor no tiene el formato del tipo.
- `404` — no existe la persona.
- `409` — la persona ya tiene registrado ese medio de contacto.

### `POST /personas-colaboradoras/:id/agregarHabilidad`

Agrega una habilidad existente a la persona.

**Body**
| Campo             | Tipo   | Requerido | Descripción                                        |
|-------------------|--------|-----------|----------------------------------------------------|
| `habilidadCodigo` | string | Sí        | Código de una [habilidad](#habilidades) existente. |

**Respuestas**
- `201` — persona actualizada con la nueva habilidad.
- `400` — falta `habilidadCodigo`.
- `404` — no existe la persona o la habilidad con ese código.
- `409` — la persona ya tiene esa habilidad.

### `GET /personas-colaboradoras/:id/notificaciones`

Obtiene todas las notificaciones recibidas por la persona colaboradora (bandeja de mensajes de invitaciones de organizaciones/proyectos), de la más reciente a la más antigua. Informan solo el `tipo` de los medios externos utilizados, no los datos de contacto.

**Respuestas**
- `200` — array de notificaciones recibidas por la persona.
- `404` — no existe la persona colaboradora con ese `id`.

### `GET /personas-colaboradoras/:id/contacto`

Devuelve los datos de contacto de la persona, que no figuran en su perfil público. **Requiere la sesión de un colectivo** (`Authorization: Bearer <token>`), y solo funciona si ese colectivo **aceptó una postulación** de la persona a alguno de sus proyectos. Una postulación pendiente, rechazada o dada de baja no alcanza: si la persona se da de baja (o el colectivo la desasocia), el colectivo pierde el acceso. Que la postulación sea anónima no cambia nada: lo anónimo es lo que se muestra públicamente, no lo que ve el colectivo que la aceptó.

**Respuesta `200`**
```json
{
  "id": "665f1c2e8f1b2c0012345678",
  "nombreFantasia": "anag",
  "nombre": "Ana",
  "apellido": "Gómez",
  "mediosDeContacto": [
    { "tipo": "Email", "valor": "ana@example.org" },
    { "tipo": "WhatsApp", "valor": "+5491112345678" }
  ]
}
```

**Respuestas**
- `200` — datos de contacto de la persona.
- `401` — falta el token de sesión, es inválido o venció.
- `403` — la sesión no es de un colectivo, o el colectivo no tiene una postulación aceptada de la persona.
- `404` — no existe la persona (también si el `id` no tiene formato válido).

---

## Habilidades

Recurso base: `/habilidades`

### `POST /habilidades`

Crea una habilidad. El `codigo` no se envía: lo calcula el servidor a partir del título, normalizado en snake_case (sin tildes, en minúsculas y con `_` en lugar de espacios y símbolos). Por ejemplo, `"Desarrollo Web React"` da `desarrollo_web_react`. Si se envía un `codigo` en el body, se ignora.

**Body**
| Campo         | Tipo   | Requerido | Descripción                                            |
|---------------|--------|-----------|--------------------------------------------------------|
| `titulo`      | string | Sí        | Nombre de la habilidad. Con él se calcula el `codigo`. |
| `descripcion` | string | No        | Descripción de la habilidad.                           |

**Respuestas**
- `201` — habilidad creada (incluye el `codigo` calculado).
- `400` — falta `titulo`, o no tiene ninguna letra ni número.
- `409` — ya existe una habilidad con el mismo `codigo` (el mismo título normalizado).

### `GET /habilidades`

Lista todas las habilidades. Las habilidades se persisten en MongoDB (colección `habilidades`) y se precargan con `npm run seed`.

**Respuesta `200`**: array de habilidades.

---

## Estadísticas

### `GET /estadisticas`

Métricas globales de la plataforma (requerimiento adicional 30). **Es público: no requiere sesión.** Los conteos se calculan con el **Aggregation Framework de MongoDB** (requerimiento adicional 16). No incluye datos de personas: solo cantidades y los títulos de las habilidades. No cuenta proyectos ni perfiles dados de baja, y un estado sin datos se informa en `0`.

**Respuesta `200`** (con el seed de la demo)
```json
{
  "proyectos": { "total": 4, "publicados": 3, "cerrados": 1, "recibiendoPostulaciones": 3 },
  "colectivos": 3,
  "personasColaboradoras": 12,
  "perfiles": 7,
  "postulaciones": {
    "total": 7,
    "porEstado": { "Pendiente": 2, "Aceptada": 4, "Rechazada": 1, "Baja": 0 },
    "colaboracionesActivas": 4,
    "anonimas": 1
  },
  "habilidadesMasPedidas": [
    { "codigo": "testing_e2e_con_cypress", "titulo": "Testing E2E con Cypress", "perfiles": 3 }
  ],
  "generadoEl": "2026-11-14T13:23:30.122Z"
}
```

- `recibiendoPostulaciones`: proyectos publicados con la búsqueda abierta, sin la fecha límite vencida ni la fecha de cierre programada cumplida (la misma regla que la búsqueda de proyectos).
- `colaboracionesActivas`: postulaciones aceptadas, que son las que figuran como colaboraciones en los proyectos.
- `habilidadesMasPedidas`: hasta 5, de las que más perfiles piden como requeridas a las que menos (a igual cantidad, por título).

---

## Modelos y valores permitidos

### `TipoDeColectivo`

- `Fundación`
- `Asociación barrial`
- `ONG`
- `Asamblea`

### `UnidadCompromiso`

- `Horas totales`
- `Horas semanales`
- `Horas mensuales`

### `EstadoProyecto`

- `Publicado`
- `Cerrado`

### `TipoMedioContacto`

- `Email`
- `WhatsApp`
- `SMS`

### `ModalidadColaboracion`

- `Gratuita`
- `Con incentivo económico`
- `Con posibilidad de contratación`

---

## Notas

- Todas las entidades se persisten en MongoDB. Las habilidades, personas, colectivos y proyectos (con sus hitos) de ejemplo se precargan con `npm run seed --workspace=backend`.
- Esta documentación describe el estado actual de la API en la rama `develop` y debe actualizarse a medida que se agreguen o modifiquen endpoints.
Este repositorio es la base para el Trabajo Práctico de la materia **Desarrollo de Software (DDS)** de la carrera **Ingeniería en Sistemas de Información** de la **UTN FRBA**. Se trata de un **monorepo** que integra una aplicación frontend con Create React App y un backend con Express, facilitando el desarrollo y la gestión de ambos proyectos en un único entorno.

## 📦 Estructura del Proyecto

El monorepo está organizado de la siguiente manera:

```
.
├── packages/
│   ├── backend/        # Servidor Express.js
│   └── frontend/       # Aplicación React (Create React App)
├── package.json        # Configuración del monorepo (root)
├── README.md           # Este archivo
└── .env.example        # Ejemplo de configuración de variables de entorno
```

## ⚙️ Paquetes

Este monorepo utiliza **`npm workspaces`** para gestionar los diferentes paquetes.

### Backend (`packages/backend`)

El backend está construido con Express.js y utiliza las siguientes dependencias:

- **`express`**: El framework web para Node.js, utilizado para construir la API.
- **`mongoose`**: ODM para persistir las entidades en MongoDB.
- **`cors`**: Middleware para Express que habilita Cross-Origin Resource Sharing (CORS), necesario para permitir que el frontend acceda al backend desde un origen diferente.
- **`dotenv`**: Carga variables de entorno desde un archivo `.env` en `process.env`. Es crucial para configurar el puerto del servidor, los orígenes permitidos y la conexión a la base de datos.
- **`swagger-jsdoc`** y **`swagger-ui-express`**: Generan y sirven la documentación interactiva de la API (Swagger / OpenAPI).
- **`jest`** (desarrollo): Tests unitarios de las capas de dominio y de servicios.

El backend sigue una arquitectura de capas: `domain` (reglas del negocio), `schemas` (Mongoose), `repository` (acceso a datos), `services` (casos de uso), `controllers` y `routes`.

La idea es dar lo mínimo para levantar el servidor, y que durante el desarrollo del TP se vayan agregando las dependencias necesarias.

La documentación de la API REST está disponible en Swagger. Con el backend levantado se puede ver y probar en `http://localhost:<SERVER_PORT>/api-docs` (la especificación en crudo está en `/api-docs.json`). Cada recurso se documenta en su propio archivo YAML dentro de [`packages/backend/docs`](packages/backend/docs), así que al agregar o cambiar un endpoint hay que actualizar el archivo del recurso correspondiente. Quedan además las notas escritas en [`packages/backend/API.md`](packages/backend/API.md).

### Frontend (`packages/frontend`)

El frontend es una aplicación de React generada con Create React App.

## 🚀 Inicio Rápido

Seguí estos pasos para poner en marcha el proyecto:

### 1\. Instalación de Dependencias

Desde la raíz del monorepo, ejecutá:

```bash
npm install
```

Esto instalará todas las dependencias para la raíz y para los paquetes `frontend` y `backend`.

### 2\. Configuración de Variables de Entorno

Creá un archivo `.env` en el directorio `packages/backend`. Podés usar el archivo `.env.example` como plantilla.

```
# packages/backend/.env
ALLOWED_ORIGINS=http://localhost:3000,http://127.0.0.1:3000
SERVER_PORT=8000
MONGODB_URI=mongodb://root:secret@localhost:27017
MONGODB_DB_NAME=codigo-a-voluntad
JWT_SECRET=cambiar-por-un-secreto-largo-y-aleatorio
JWT_EXPIRES_IN=8h
```

- **`ALLOWED_ORIGINS`**: Define los orígenes permitidos para las solicitudes CORS. Asegurate de incluir la URL donde se ejecuta tu frontend (por defecto, `http://localhost:3000` para Create React App). Si no se define, la API acepta cualquier origen. Cuando se despliegue el frontend, acá se deberá incluir su URL.
- **`SERVER_PORT`**: El puerto en el que se ejecutará el servidor backend (por defecto `8000`). En Render no se define: la plataforma asigna el puerto con la variable `PORT`, que la aplicación toma automáticamente.
- **`MONGODB_URI`**: URI del servidor de MongoDB, sin el nombre de la base ni parámetros (se agregan en `config/database.js`). Para MongoDB Atlas se usa la cadena `mongodb+srv://USUARIO:CONTRASENIA@<cluster>.mongodb.net`.
- **`MONGODB_DB_NAME`**: Nombre de la base de datos que usa la aplicación.
- **`JWT_SECRET`**: Secreto con el que se firman los tokens de sesión. Es obligatorio: sin él el backend no arranca. En producción tiene que ser largo, aleatorio y no estar en el repositorio.
- **`JWT_EXPIRES_IN`**: Cuánto dura una sesión antes de tener que volver a iniciarla (por defecto `8h`).

#### Base de datos (MongoDB)

El backend necesita una instancia de MongoDB. Hay dos opciones:

**Local, con Docker:**

```bash
docker run -d --name codigo-a-voluntad-mongo -p 27017:27017 -e MONGO_INITDB_ROOT_USERNAME=root -e MONGO_INITDB_ROOT_PASSWORD=secret mongo:6
```

**MongoDB Atlas (nube):** crear un cluster gratuito, un usuario de base de datos, permitir el acceso de red desde la IP que corresponda y usar la cadena `mongodb+srv://...` como `MONGODB_URI`.

Una vez que la base está disponible, cargá los datos iniciales con:

```bash
npm run seed --workspace=backend
```

El seed carga habilidades, personas colaboradoras, colectivos, proyectos (con sus hitos), perfiles y usuarios de demo. Se puede correr varias veces sin duplicar datos, pero vuelve a escribir los valores originales de los registros del seed: si modificaste alguno por la API, el seed lo pisa.

#### Inicio de sesión

Las rutas privadas piden el encabezado `Authorization: Bearer <token>`. El token lo devuelven `POST /auth/login` y los registros (`POST /auth/registro/persona-colaboradora` y `POST /auth/registro/colectivo`); `GET /auth/me` devuelve quién inició sesión. En Swagger (`/api-docs`) se puede cargar el token con el botón *Authorize*.

El seed carga estas cuentas de demo, todas con la contraseña `demo1234` (son datos de prueba: no deben existir en una base de producción):

| Email | Rol |
|---|---|
| `ana.gomez@example.org` | Persona colaboradora (acepta mensajería interna) |
| `bruno.rivas@example.org` | Persona colaboradora (no acepta mensajería interna) |
| `asamblea.chacabuco@example.org` | Colectivo (Asamblea Parque Chacabuco) |
| `creando.futuro@example.org` | Colectivo (Fundación Creando Futuro) |

### 3\. Ejecución de la Aplicación

Podés iniciar el frontend y el backend por separado o ambos a la vez:

#### Ejecutar el Backend

```bash
npm run start:backend
```

Para el desarrollo con reinicio automático:

```bash
npm run dev:backend
```

#### Ejecutar el Frontend

```bash
npm run start:frontend
```

#### Ejecutar Ambos (Desarrollo)

Para iniciar el backend en modo `dev` y el frontend simultáneamente, usá:

```bash
npm run start:dev
```

#### Ejecutar los tests

Corre los tests unitarios (Jest) de las capas de dominio y de servicios del backend.

```bash
npm test
```

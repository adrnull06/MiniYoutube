# Mini YouTube

Catálogo de videos con reproducción en línea, construido como proyecto full-stack de portafolio con **Next.js 16 (App Router)**, **React 19**, **SQL Server** y **Azure Blob Storage** como almacenamiento opcional de los archivos de video.

La aplicación consulta los metadatos de los videos desde SQL Server, expone una API REST con Route Handlers de Next.js y permite buscar y reproducir los videos directamente en el navegador. Incluye tres videos de demostración y datos de prueba para ejecutarse localmente sin necesidad de una cuenta de Azure.

## Vista previa

![Demostración del catálogo, búsqueda y reproducción](docs/demo.gif)

| Catálogo de videos | Reproducción integrada |
| --- | --- |
| ![Catálogo de videos](docs/screenshots/01-catalogo.png) | ![Reproducción de un video](docs/screenshots/02-reproduccion.png) |

| Búsqueda local | Estado sin resultados |
| --- | --- |
| ![Búsqueda local por título o descripción](docs/screenshots/03-busqueda.png) | ![Estado sin resultados](docs/screenshots/04-sin-resultados.png) |

## Objetivo

Demostrar una integración completa entre frontend y backend dentro de un mismo proyecto Next.js:

- Renderizar un catálogo de videos con una interfaz oscura, responsiva y sin librerías de UI externas.
- Consumir una API propia construida con Route Handlers (`GET /api/videos` y `GET /api/health`).
- Consultar metadatos reales en SQL Server mediante el driver `mssql` y un pool de conexiones compartido.
- Resolver la ubicación de cada video en Azure Blob Storage o, en su defecto, en archivos locales de `public/videos`.
- Mantener una configuración reproducible en local mediante variables de entorno y un script SQL con datos de ejemplo.

## Funcionalidades implementadas

- **Catálogo de videos**: obtiene los videos desde `GET /api/videos` y los muestra en tarjetas con título, descripción, vistas, fecha relativa y duración real.
- **Reproducción en el navegador**: cada tarjeta incluye un `<video>` HTML5 con controles nativos, `preload="metadata"` y póster local.
- **Búsqueda local**: filtra en el cliente por título y descripción, ignorando mayúsculas y tildes. No requiere un endpoint de búsqueda en el backend.
- **Estados de interfaz**: carga, error con botón de reintento, catálogo vacío, búsqueda sin resultados y aviso cuando un video no se puede cargar.
- **Resolución flexible de videos**: usa Azure Blob Storage si `AZURE_STORAGE_ACCOUNT_NAME` está configurado; si no, sirve `/videos/<archivo>` desde `public/videos`.
- **API de salud**: `GET /api/health` comprueba la conexión a SQL Server con `SELECT 1`.
- **Configuración validada**: si faltan variables requeridas de SQL Server, la API devuelve un mensaje claro en lugar de fallar sin contexto.
- **Diseño responsivo**: interfaz con CSS Modules, sin Tailwind, Bootstrap ni librerías de componentes.
- **Datos demo incluidos**: `database_setup.sql` crea la base, la tabla, los índices y tres registros de ejemplo; `public/videos/` incluye los tres clips MP4 que corresponden a esos registros.

### Fuera del alcance actual

Estas funciones **no** están implementadas en el código y no deben asumirse al revisar el proyecto:

- Subida de videos desde la interfaz o por API.
- Likes, comentarios, compartir o suscripciones.
- Autenticación, autorización, panel de administración o múltiples usuarios.
- Contador de vistas incrementado automáticamente al reproducir (las vistas son un valor almacenado en SQL Server).
- Búsqueda, paginación o filtros en el backend.
- URLs firmadas (SAS) para videos privados: si se usa Azure Blob Storage, el contenedor debe permitir lectura pública de los blobs.
- Pruebas automatizadas y pipeline de CI.

## Tecnologías y versiones

| Componente | Versión / detalle |
| --- | --- |
| Next.js | 16.1.6 (App Router, Route Handlers, `reactCompiler: true`) |
| React / React DOM | 19.2.3 |
| SQL Server | Azure SQL Database o SQL Server 2019+ (probado con SQL Server 2025 Express) |
| Driver SQL | `mssql` `^12.2.0` |
| Almacenamiento de videos | Azure Blob Storage (opcional) o `public/videos` en local |
| Estilos | CSS Modules (`page.module.css`) + `globals.css` |
| Lint | ESLint `^9` + `eslint-config-next` 16.1.6 |
| Node.js | 20.9 o superior (probado con 24.21.0) |

**Dependencias retiradas:** el código no usa MongoDB/Mongoose, MySQL, Express, CORS, Dotenv ni el SDK `@azure/storage-blob`. Se eliminaron de `package.json` y del lockfile para que el stack real sea SQL Server + Next.js.

## Arquitectura

```text
┌─────────────────────────────────────────────────────────────┐
│ Navegador                                                   │
│  React 19 / Next.js App Router                              │
│  ├─ Catálogo + búsqueda local + reproductor HTML5           │
│  └─ fetch GET /api/videos                                   │
└──────────────────────────┬──────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────────┐
│ Backend en Next.js (src/app/api)                            │
│  ├─ GET /api/videos  ──┐                                    │
│  └─ GET /api/health  ──┤ usa src/lib/db.js (pool compartido)│
└──────────────────────────┼──────────────────────────────────┘
                           │ mssql
                           ▼
                 ┌───────────────────┐
                 │ SQL Server        │
                 │ dbo.videos        │
                 └─────────┬─────────┘
                           │ blob_Name
            ┌──────────────┴───────────────┐
            ▼                              ▼
 ┌──────────────────────┐      ┌─────────────────────────────┐
 │ Azure Blob Storage   │      │ public/videos (local)       │
 │ <account>.blob...    │      │ /videos/<archivo>           │
 └──────────────────────┘      └─────────────────────────────┘
```

**Flujo de una petición:**

1. El navegador carga `/` y ejecuta `fetch('/api/videos')`.
2. `src/app/api/videos/route.js` consulta `dbo.videos` en SQL Server y transforma las columnas españolas (`id_video`, `titulo`, `descripcion`, `blob_Name`, `fecha_subida`, `vistas`) a un JSON con campos en camelCase.
3. El backend construye `videoUrl`: usa Azure Blob Storage si existe `AZURE_STORAGE_ACCOUNT_NAME`; si no, devuelve `/videos/<blob_Name>`.
4. El componente cliente muestra las tarjetas y el navegador carga el video directamente desde la URL indicada para reproducirlo con los controles nativos.

## ¿Se necesita una cuenta de Azure?

**No para ejecutar el proyecto en local.** Hay dos formas de levantarlo:

| Modo | SQL Server | Archivos de video | ¿Cuenta Azure? |
| --- | --- | --- | --- |
| **Local (recomendado para probar)** | SQL Server Express, Developer o contenedor Docker | `public/videos/` (los 3 clips demo ya están incluidos) | No |
| **Azure (nube)** | Azure SQL Database | Azure Blob Storage, contenedor `videos` | Sí |

En ambos casos el código de la aplicación es el mismo. La única diferencia está en las variables de entorno y en dónde se alojan los videos.

> No hay una demo pública desplegada en una URL externa. Los pasos de la sección siguiente permiten reproducir el proyecto completo en tu máquina con los datos de prueba incluidos.

## Instalación y ejecución local

### Requisitos previos

- Node.js 20.9 o superior y npm.
- Un servidor SQL Server accesible. Puedes usar SQL Server Express/Developer local o un contenedor Docker con SQL Server.
- Opcional: una cuenta de Azure con Azure SQL Database y Azure Blob Storage para el modo nube.

### 1. Clonar e instalar dependencias

```bash
git clone <url-de-tu-repositorio>
cd MiniYoutube
npm install
```

### 2. Crear el archivo de entorno

```bash
cp .env.local.example .env.local
```

En PowerShell de Windows:

```powershell
Copy-Item .env.local.example .env.local
```

Edita `.env.local` con tus valores. El archivo `.env.local` está ignorado por Git; `.env.local.example` solo contiene marcadores de posición, sin credenciales reales.

### 3. Preparar la base de datos

El script [`database_setup.sql`](database_setup.sql) es idempotente: crea la base `miniyoutube` si no existe, crea `dbo.videos` con las columnas correctas, añade un índice y tres registros demo.

**Opción A — SQL Server local con `sqlcmd`:**

```bash
sqlcmd -S "localhost,1433" -E -C -f 65001 -i database_setup.sql
```

Ajusta `-S` al nombre o puerto de tu instancia (por ejemplo `localhost\\SQLEXPRESS` o el puerto TCP que tengas configurado). También puedes ejecutar el script desde SQL Server Management Studio (SSMS) o Azure Data Studio.

**Opción B — SQL Server en Docker:**

```bash
docker run --name miniyoutube-sql \
  -e "ACCEPT_EULA=Y" \
  -e "MSSQL_SA_PASSWORD=MiniYoutube_2026!" \
  -p 1433:1433 \
  -v "%cd%:/scripts" \
  -d mcr.microsoft.com/mssql/server:2022-latest

docker exec -it miniyoutube-sql /opt/mssql-tools18/bin/sqlcmd \
  -S localhost -U sa -P "MiniYoutube_2026!" -C -f 65001 -i /scripts/database_setup.sql
```

> En macOS/Linux cambia `%cd%` por `$(pwd)`. Usa una contraseña propia y no publiques credenciales reales.

Si usas SQL Server Express con autenticación de Windows, crea un login SQL para la aplicación (o usa el login `sa`). El driver `mssql` se conecta con usuario y contraseña SQL:

```sql
-- Ejecutar una vez con un usuario administrador, por ejemplo: sqlcmd -S localhost -E -C
CREATE LOGIN miniyoutube_app WITH PASSWORD = 'UnaPasswordFuerte!';
-- Dentro de la base miniyoutube:
CREATE USER miniyoutube_app FOR LOGIN miniyoutube_app;
ALTER ROLE db_datareader ADD MEMBER miniyoutube_app;
```

### 4. Configurar `.env.local` para el modo local

Ejemplo funcionando con SQL Server en `localhost:1433` y videos locales en `public/videos`:

```env
AZURE_SQL_SERVER=localhost
AZURE_SQL_PORT=1433
AZURE_SQL_DATABASE=miniyoutube
AZURE_SQL_USER=sa
AZURE_SQL_PASSWORD=MiniYoutube_2026!
AZURE_SQL_ENCRYPT=false
AZURE_SQL_TRUST_SERVER_CERTIFICATE=true
AZURE_STORAGE_CONTAINER_NAME=videos
# AZURE_STORAGE_ACCOUNT_NAME se deja sin definir para usar public/videos
```

No definas `AZURE_STORAGE_ACCOUNT_NAME` si quieres usar los archivos locales. Los tres MP4 de `public/videos/` ya coinciden con los `blob_Name` de los registros demo.

### 5. Ejecutar la aplicación

```bash
npm run dev
```

Abre [http://localhost:3000](http://localhost:3000). Deberías ver el catálogo con tres videos demo y poder reproducirlos, buscarlos y limpiar la búsqueda.

Para probar el build de producción:

```bash
npm run build
npm run start
```

## Configuración: variables de entorno

Copia `.env.local.example` a `.env.local`. Las variables usadas por el código son:

| Variable | Obligatoria | Valor por defecto | Descripción |
| --- | --- | --- | --- |
| `AZURE_SQL_SERVER` | Sí | — | Servidor SQL Server. En Azure: `tu-servidor.database.windows.net`. En local: `localhost` (con puerto) o el host correspondiente. |
| `AZURE_SQL_DATABASE` | No | `miniyoutube` | Nombre de la base de datos. |
| `AZURE_SQL_USER` | Sí | — | Usuario SQL con permisos de lectura sobre `dbo.videos`. |
| `AZURE_SQL_PASSWORD` | Sí | — | Contraseña del usuario SQL. |
| `AZURE_SQL_PORT` | No | — | Puerto TCP de SQL Server. Útil para instancias locales; en Azure normalmente no se define. |
| `AZURE_SQL_INSTANCE_NAME` | No | — | Nombre de instancia con nombre (por ejemplo `SQLEXPRESS`). Alternativa a `AZURE_SQL_PORT`. |
| `AZURE_SQL_ENCRYPT` | No | `true` | `true`/`false` para cifrar la conexión. En Azure debe quedar `true`; en local puede ser `false`. |
| `AZURE_SQL_TRUST_SERVER_CERTIFICATE` | No | `false` | `true` para aceptar el certificado local autogenerado por SQL Server Express; en Azure debe quedar `false`. |
| `AZURE_STORAGE_ACCOUNT_NAME` | No | — | Nombre de la cuenta de Azure Storage. Si se define, los videos se cargan desde `https://<cuenta>.blob.core.windows.net/<contenedor>/<blob_Name>`. Si se omite, se usa `/videos/<blob_Name>` desde `public/videos`. |
| `AZURE_STORAGE_CONTAINER_NAME` | No | `videos` | Nombre del contenedor de blobs. |

> La aplicación **no** utiliza `AZURE_STORAGE_CONNECTION_STRING` ni claves de cuenta: solo construye la URL pública del blob a partir del nombre de la cuenta. Si necesitas videos privados con SAS, habría que ampliar el backend.

## Uso con Azure (opcional)

Para ejecutar el proyecto con servicios de Azure:

1. **Azure SQL Database**: crea un servidor SQL lógico y una base de datos (por ejemplo `miniyoutube`). Configura el firewall para aceptar la IP desde la que ejecutas la app y ejecuta `database_setup.sql` con SSMS, Azure Data Studio o `sqlcmd`.
2. **Azure Blob Storage**: crea una cuenta de almacenamiento y un contenedor llamado `videos`. Para que el navegador pueda reproducir los videos sin SAS, permite acceso de lectura público a los blobs (nivel de acceso `Blob`, no `Container` necesariamente). Sube los archivos de `public/videos/` conservando sus nombres (`demo-catalogo.mp4`, `demo-api.mp4`, `demo-reproduccion.mp4`) o sube tus propios videos y registra sus nombres en la columna `blob_Name`.
3. **Variables de entorno**:

```env
AZURE_SQL_SERVER=tu-servidor.database.windows.net
AZURE_SQL_DATABASE=miniyoutube
AZURE_SQL_USER=tu_usuario
AZURE_SQL_PASSWORD=tu_password
AZURE_STORAGE_ACCOUNT_NAME=tucuenta
AZURE_STORAGE_CONTAINER_NAME=videos
```

Con Azure, las opciones de conexión seguras quedan por defecto (`encrypt=true`, `trustServerCertificate=false`); no definas los flags locales a menos que sea necesario.

Para saber cómo agregar más videos manualmente, consulta la sección [Gestión de videos](MANUAL_USO.md#gestión-de-videos) del manual o la referencia técnica en [`BACKEND.md`](BACKEND.md).

## API

| Método | Ruta | Descripción |
| --- | --- | --- |
| `GET` | `/api/videos` | Devuelve todos los videos de `dbo.videos` ordenados por `fecha_subida` descendente. |
| `GET` | `/api/health` | Comprueba que el backend y la conexión a SQL Server respondan. |

Ejemplo de respuesta de `GET /api/videos`:

```json
{
  "success": true,
  "count": 3,
  "data": [
    {
      "videoId": "video001",
      "title": "Demo: recorrido por el catálogo",
      "description": "Video de ejemplo que muestra el catálogo de Mini YouTube con búsqueda local y reproducción integrada.",
      "views": 128,
      "uploadedAt": "2026-12-29T15:06:23.621Z",
      "videoUrl": "/videos/demo-catalogo.mp4"
    }
  ]
}
```

La documentación completa de contratos, errores y configuración del backend está en [`BACKEND.md`](BACKEND.md).

## Estructura del proyecto

```text
MiniYoutube/
├── database_setup.sql            # Esquema, índice y datos demo idempotentes
├── .env.local.example            # Plantilla de variables de entorno sin secretos
├── docs/
│   ├── demo.gif                  # Demostración animada del catálogo y reproductor
│   └── screenshots/              # Capturas del catálogo, reproducción y búsqueda
├── public/
│   ├── hola.jpeg                 # Póster de los reproductores
│   └── videos/                   # Videos demo servidos en modo local
│       ├── demo-catalogo.mp4
│       ├── demo-api.mp4
│       └── demo-reproduccion.mp4
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── health/route.js   # GET /api/health
│   │   │   └── videos/route.js   # GET /api/videos
│   │   ├── globals.css
│   │   ├── layout.js             # Metadatos y layout raíz
│   │   ├── page.js               # Catálogo, búsqueda y reproductor
│   │   └── page.module.css
│   └── lib/
│       └── db.js                 # Configuración SQL Server y pool compartido
├── BACKEND.md                    # Documentación técnica del backend
├── MANUAL_USO.md                 # Manual de instalación, uso y mantenimiento
├── README.md
└── package.json
```

## Scripts disponibles

| Comando | Descripción |
| --- | --- |
| `npm run dev` | Inicia el servidor de desarrollo en `http://localhost:3000`. |
| `npm run build` | Genera el build de producción de Next.js. |
| `npm run start` | Sirve el build de producción (requiere `npm run build`). |
| `npm run lint` | Ejecuta ESLint con la configuración de Next.js. |

## Esquema de datos

La tabla consultada por el backend es `dbo.videos`:

| Columna | Tipo | Notas |
| --- | --- | --- |
| `id_video` | `NVARCHAR(64)` | Clave primaria. |
| `titulo` | `NVARCHAR(200)` | Título visible en el catálogo. |
| `descripcion` | `NVARCHAR(MAX)` | Descripción usada también por la búsqueda local. |
| `blob_Name` | `NVARCHAR(255)` | Nombre del archivo en Azure Blob Storage o en `public/videos`. |
| `fecha_subida` | `DATETIME2` | Fecha usada para ordenar y mostrar el tiempo relativo. |
| `vistas` | `INT` | Número de vistas almacenado; no se incrementa automáticamente. |

## Documentación relacionada

- [`MANUAL_USO.md`](MANUAL_USO.md): guía de uso, instalación local, mantenimiento y solución de problemas.
- [`BACKEND.md`](BACKEND.md): contrato de los endpoints, lógica de conexión, resolución de URLs y seguridad.
- [`database_setup.sql`](database_setup.sql): script de base de datos y datos de prueba.
- [`.env.local.example`](.env.local.example): plantilla de configuración.

## Posibles mejoras futuras

- Endpoint para subir videos y registrar metadatos (con autenticación y validación de archivos).
- URLs firmadas (SAS) o proxy de streaming para videos privados en Azure Blob Storage.
- Incremento de vistas al reproducir y paginación/filtros en el backend.
- Pruebas automatizadas de API y de interfaz, además de un pipeline de integración continua.

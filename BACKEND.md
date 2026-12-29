# Backend de Mini YouTube

Backend integrado en Next.js 16 mediante **Route Handlers** del App Router. Usa **SQL Server** (`mssql`) para almacenar los metadatos del catálogo y resuelve la URL de cada video hacia **Azure Blob Storage** o hacia archivos locales en `public/videos`.

No hay servidor Express separado, ni MongoDB, ni MySQL, ni SDK de Azure Storage: el backend son tres archivos dentro de `src/`.

## Estructura de archivos

```text
src/
├── lib/
│   └── db.js                     # Configuración de SQL Server y pool compartido
└── app/
    └── api/
        ├── videos/
        │   └── route.js          # GET /api/videos
        └── health/
            └── route.js          # GET /api/health
```

Archivos relacionados:

- `.env.local.example`: plantilla de variables de entorno (sin credenciales reales).
- `database_setup.sql`: creación idempotente de base, tabla, índice y datos demo.
- `public/videos/`: archivos MP4 usados cuando no se configura Azure Blob Storage.
- `src/app/page.js`: cliente que consume `GET /api/videos`.

> Solo existen dos endpoints: `GET /api/videos` y `GET /api/health`. El antiguo endpoint de diagnóstico `/api/test` fue eliminado.

## Endpoints

### `GET /api/videos`

Devuelve todos los videos registrados en `dbo.videos`, ordenados por `fecha_subida` descendente. La ruta declara `export const dynamic = 'force-dynamic'` para que la respuesta no se almacene en caché estática.

Consulta SQL ejecutada:

```sql
SELECT
  id_video,
  titulo,
  descripcion,
  blob_Name,
  fecha_subida,
  vistas
FROM dbo.videos
ORDER BY fecha_subida DESC
```

**Respuesta `200 OK`:**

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

**Mapeo de columnas SQL a JSON:**

| Columna SQL | Campo JSON | Tipo JSON | Notas |
| --- | --- | --- | --- |
| `id_video` | `videoId` | string | Clave primaria. |
| `titulo` | `title` | string | Título visible. |
| `descripcion` | `description` | string o `null` | Descripción visible y usada por la búsqueda local. |
| `vistas` | `views` | number | Valor almacenado; no se incrementa en el backend. |
| `fecha_subida` | `uploadedAt` | string ISO 8601 | `Date` de JS serializado por `NextResponse.json`. |
| `blob_Name` | `videoUrl` | string | URL relativa local o URL pública de Azure Blob Storage. |

La respuesta no aplica paginación, filtros ni búsqueda: siempre devuelve todos los registros. El filtrado por texto ocurre en el navegador.

**Respuestas de error (`500`):**

```json
{
  "success": false,
  "message": "Mensaje legible para el usuario"
}
```

Algunos errores incluyen también `"code"` con el código del driver o `ERROR_DESCONOCIDO`. El error completo se registra en la consola del servidor (`console.error`).

| Condición | `message` devuelto |
| --- | --- |
| Faltan `AZURE_SQL_SERVER`, `AZURE_SQL_USER` o `AZURE_SQL_PASSWORD` | `Faltan variables de entorno de SQL Server: <lista>. Revisa .env.local` |
| Error de autenticación (`error.code === 'ELOGIN'`) | `Credenciales incorrectas de SQL Server` |
| Tiempo de espera agotado (`error.code === 'ETIMEOUT'`) | `Timeout: revisa el firewall o la red de SQL Server` |
| `EREQUEST` con mensaje `Invalid object name` | `La tabla "videos" no existe` |
| Cualquier otro error | `Error interno al consultar los videos` con `code` |

### `GET /api/health`

Comprueba que el proceso de Next.js puede obtener el pool de conexiones y ejecutar una consulta mínima (`SELECT 1 AS test`). También declara `dynamic = 'force-dynamic'`.

**Respuesta `200 OK`:**

```json
{
  "status": "OK",
  "timestamp": "2026-12-29T17:07:27.070Z",
  "message": "Backend y SQL Server funcionando correctamente",
  "database": "SQL Server conectado"
}
```

**Respuesta `500`:**

```json
{
  "status": "ERROR",
  "timestamp": "2026-12-29T17:07:27.070Z",
  "message": "Error en la conexion a SQL Server"
}
```

Si el error es de configuración incompleta, `message` contiene el detalle de las variables faltantes. El endpoint no devuelve la contraseña ni el stack trace.

## Conexión a SQL Server (`src/lib/db.js`)

`src/lib/db.js` centraliza la configuración para que ambos endpoints compartan el mismo pool:

- `getSqlConfig()` valida que existan `AZURE_SQL_SERVER`, `AZURE_SQL_USER` y `AZURE_SQL_PASSWORD`. Si falta alguna, lanza un error con `code = 'CONFIG_INCOMPLETA'`.
- `getPool()` crea una única instancia de `sql.ConnectionPool`, la conecta y reutiliza la promesa entre peticiones. Si la conexión falla, limpia la promesa para permitir un nuevo intento.
- El pool se configura con `max: 10`, `min: 0`, `idleTimeoutMillis: 100000`.
- Timeouts: `connectionTimeout: 30000` y `requestTimeout: 30000` milisegundos.
- `enableArithAbort: true` en las opciones de conexión.

### Variables de entorno

| Variable | Obligatoria | Default en código | Descripción |
| --- | --- | --- | --- |
| `AZURE_SQL_SERVER` | Sí | — | Host o IP del servidor SQL Server. En Azure: `tu-servidor.database.windows.net`. |
| `AZURE_SQL_DATABASE` | No | `miniyoutube` | Base de datos a usar. |
| `AZURE_SQL_USER` | Sí | — | Usuario SQL. |
| `AZURE_SQL_PASSWORD` | Sí | — | Contraseña del usuario SQL. |
| `AZURE_SQL_PORT` | No | — | Puerto TCP; se convierte con `Number()`. Útil para SQL Server local. |
| `AZURE_SQL_INSTANCE_NAME` | No | — | Se asigna a `options.instanceName` para instancias con nombre. |
| `AZURE_SQL_ENCRYPT` | No | `true` | Se interpreta como booleano: solo `"true"` activa; cualquier otro valor desactiva. |
| `AZURE_SQL_TRUST_SERVER_CERTIFICATE` | No | `false` | Se interpreta como booleano; usar `true` solo en local con certificado autofirmado. |
| `AZURE_STORAGE_ACCOUNT_NAME` | No | — | Si está definido, activa las URLs de Azure Blob Storage. |
| `AZURE_STORAGE_CONTAINER_NAME` | No | `videos` | Contenedor usado para construir la URL de Azure. |

La opción `encrypt` y `trustServerCertificate` están en `options` de la configuración de `mssql`; `port` y `options.instanceName` se añaden solo si las variables correspondientes existen.

**No se usa** `AZURE_STORAGE_CONNECTION_STRING`, claves de cuenta ni SAS. La aplicación no sube archivos ni firma URLs.

## Resolución de la URL de video

La función `buildVideoUrl(blobName)` de `src/app/api/videos/route.js` decide entre dos destinos:

1. **Azure Blob Storage** si `AZURE_STORAGE_ACCOUNT_NAME` tiene un valor:

   ```text
   https://<AZURE_STORAGE_ACCOUNT_NAME>.blob.core.windows.net/<AZURE_STORAGE_CONTAINER_NAME>/<blob_Name>
   ```

   Cada segmento de `blob_Name` se codifica con `encodeURIComponent`. El contenedor debe permitir lectura pública de los blobs para que el navegador pueda reproducir el video; si el contenedor es privado, la URL devolverá un error de autorización.

2. **Archivo local** si `AZURE_STORAGE_ACCOUNT_NAME` no está definido o está vacío:

   ```text
   /videos/<blob_Name>
   ```

   Next.js sirve ese archivo desde `public/videos/<blob_Name>`. Los tres videos demo del repositorio usan este modo.

El backend no actúa como proxy de video: devuelve la URL y el navegador carga el MP4 directamente desde Azure o desde el servidor de Next.js.

## Base de datos

`database_setup.sql` está pensado para ejecutarse en Azure SQL Database o en SQL Server local. Es idempotente:

- Crea la base `miniyoutube` si no existe.
- Crea `dbo.videos` si no existe.
- Crea el índice `IX_videos_fecha_subida` sobre `fecha_subida DESC`.
- Inserta los registros `video001`, `video002` y `video003` solo si no existen.

### Tabla `dbo.videos`

| Columna | Tipo | Restricciones | Descripción |
| --- | --- | --- | --- |
| `id_video` | `NVARCHAR(64)` | `PRIMARY KEY` | Identificador del video. |
| `titulo` | `NVARCHAR(200)` | `NOT NULL` | Título. |
| `descripcion` | `NVARCHAR(MAX)` | `NULL` | Descripción. |
| `blob_Name` | `NVARCHAR(255)` | `NOT NULL` | Nombre del archivo/blob. |
| `fecha_subida` | `DATETIME2` | `NOT NULL`, default `SYSUTCDATETIME()` | Fecha usada para ordenar y mostrar. |
| `vistas` | `INT` | `NOT NULL`, default `0` | Vistas almacenadas; no se incrementan automáticamente. |

### Datos demo

| `id_video` | `titulo` | `blob_Name` | `vistas` |
| --- | --- | --- | --- |
| `video001` | Demo: recorrido por el catálogo | `demo-catalogo.mp4` | 128 |
| `video002` | Demo: API con Next.js y SQL Server | `demo-api.mp4` | 342 |
| `video003` | Demo: reproducción desde Azure Blob Storage | `demo-reproduccion.mp4` | 87 |

Las fechas de los datos demo se calculan con `DATEADD` respecto a la hora de ejecución del script. Los archivos correspondientes están versionados en `public/videos/`.

### Ejecución del script

- **SQL Server local / SQL Express:**

  ```bash
  sqlcmd -S "localhost,1433" -E -C -f 65001 -i database_setup.sql
  ```

  Ajusta el servidor y puerto a tu instancia. La opción `-f 65001` indica UTF-8 para preservar las tildes de los textos en español.

- **Docker con SQL Server 2022:**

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

- **Azure SQL Database:** ejecuta el mismo script desde SSMS, Azure Data Studio o `sqlcmd` contra el servidor `*.database.windows.net` después de permitir tu IP en el firewall.

## Reproducir el backend en local

1. `npm install`.
2. Copia `.env.local.example` a `.env.local`.
3. Ejecuta `database_setup.sql` en tu SQL Server local o en el contenedor Docker.
4. Configura `.env.local` sin `AZURE_STORAGE_ACCOUNT_NAME` para usar los videos locales:

   ```env
   AZURE_SQL_SERVER=localhost
   AZURE_SQL_PORT=1433
   AZURE_SQL_DATABASE=miniyoutube
   AZURE_SQL_USER=sa
   AZURE_SQL_PASSWORD=MiniYoutube_2026!
   AZURE_SQL_ENCRYPT=false
   AZURE_SQL_TRUST_SERVER_CERTIFICATE=true
   AZURE_STORAGE_CONTAINER_NAME=videos
   ```

5. Ejecuta `npm run dev` y verifica:

   ```bash
   curl http://localhost:3000/api/health
   curl http://localhost:3000/api/videos
   ```

No se requiere una cuenta de Azure para este flujo. Para usar Azure, consulta la sección [Uso con Azure](README.md#uso-con-azure-opcional) del README.

## Seguridad y consideraciones

- Las credenciales viven solo en `.env.local`, que está en `.gitignore`; `.env.local.example` solo contiene marcadores de posición.
- Las respuestas de error no incluyen la contraseña ni detalles internos del stack; los detalles se registran en el servidor.
- La consulta SQL de `GET /api/videos` es fija y no recibe parámetros del usuario, por lo que no hay entrada directa para inyección SQL en el estado actual.
- No hay autenticación ni autorización: ambos endpoints son públicos dentro de la aplicación.
- No hay CORS explícito porque la interfaz y la API se sirven desde el mismo origen.
- Los videos en Azure se resuelven con URLs públicas; no se implementan URLs firmadas ni streaming seguro. No subas contenido sensible a un contenedor público.
- No hay rate limiting ni protección adicional contra abuso en los endpoints.

## Limitaciones actuales

- Solo lectura de base de datos: no existen endpoints `POST`, `PUT` ni `DELETE`.
- Sin subida de archivos, sin autenticación, sin panel de administración.
- Sin paginación, búsqueda server-side, filtros ni ordenamiento configurable.
- Sin contador de vistas actualizado al reproducir.
- Sin pruebas automatizadas ni migraciones incrementales; el esquema se gestiona con `database_setup.sql`.
- El pool es global al proceso de Node.js; en despliegues serverless con múltiples instancias cada instancia abre su propio pool.

## Documentación relacionada

- [`README.md`](README.md): presentación, arquitectura, instalación y uso de Azure.
- [`MANUAL_USO.md`](MANUAL_USO.md): manual de uso, gestión de videos y solución de problemas.
- [`database_setup.sql`](database_setup.sql): script de base de datos y datos demo.
- [`.env.local.example`](.env.local.example): plantilla de variables de entorno.

# Mini YouTube — Manual de uso

## Contenido

1. [¿Qué es Mini YouTube?](#qué-es-mini-youtube)
2. [Alcance actual](#alcance-actual)
3. [Tecnologías y versiones](#tecnologías-y-versiones)
4. [Requisitos previos](#requisitos-previos)
5. [Instalación y configuración](#instalación-y-configuración)
6. [Uso de la aplicación](#uso-de-la-aplicación)
7. [Gestión de videos](#gestión-de-videos)
8. [API y backend](#api-y-backend)
9. [Solución de problemas](#solución-de-problemas)
10. [Limitaciones y próximos pasos](#limitaciones-y-próximos-pasos)
11. [Referencia rápida](#referencia-rápida)

---

## ¿Qué es Mini YouTube?

Mini YouTube es una aplicación web de catálogo y reproducción de videos construida con Next.js 16, React 19 y SQL Server. El backend está integrado en el mismo proyecto mediante Route Handlers de Next.js: no hay un servidor Express separado ni una base de datos NoSQL.

El proyecto sirve como pieza de portafolio para demostrar:

- Consulta de datos reales desde SQL Server usando el driver `mssql`.
- Exposición de una API REST propia desde Next.js.
- Renderizado de un catálogo con búsqueda local y reproductor HTML5.
- Configuración portable entre Azure SQL + Azure Blob Storage y un entorno local con SQL Server + archivos en `public/videos`.

## Alcance actual

### Funciones implementadas

- **Catálogo de videos**: muestra los videos registrados en `dbo.videos` ordenados por fecha de subida descendente.
- **Reproducción integrada**: cada tarjeta incluye un reproductor HTML5 con controles nativos del navegador.
- **Búsqueda local**: filtra por título y descripción en el cliente; ignora mayúsculas y tildes. Los datos se cargan completos desde `/api/videos`.
- **Metadatos visibles**: título, descripción, vistas formateadas, fecha relativa en español y duración real del video leída desde sus metadatos.
- **Estados de interfaz**: cargando, error con botón para reintentar, catálogo vacío, búsqueda sin resultados y error al cargar un archivo de video.
- **Diseño responsivo**: se adapta a escritorio, tablet y móvil mediante CSS Modules.
- **Alternativa local de almacenamiento**: si no se configura Azure Storage, los videos se sirven desde `public/videos`.
- **Verificación de salud**: `GET /api/health` comprueba la conexión a SQL Server.
- **Datos y videos demo**: el repositorio incluye `database_setup.sql` y tres clips MP4 de ejemplo.

### Funciones que NO están implementadas

Estas capacidades aparecían en versiones anteriores de la documentación, pero no existen en el código:

- Subida de videos desde la interfaz o por API.
- Inicio de sesión, usuarios, roles o panel de administrador.
- Likes, comentarios, compartir o suscripciones.
- Conteo automático de vistas al reproducir (la columna `vistas` solo se lee de la base).
- Búsqueda, filtros o paginación en el backend.
- Videos privados con URLs firmadas (SAS). Si se usa Azure Blob Storage, el contenedor debe permitir la lectura pública de los blobs.
- Pruebas automatizadas.

## Tecnologías y versiones

| Tecnología | Versión en `package.json` | Uso |
| --- | --- | --- |
| Next.js | `16.1.6` | App Router, interfaz y Route Handlers del backend |
| React / React DOM | `19.2.3` | Componentes de la interfaz |
| `mssql` | `^12.2.0` | Conexión y consultas a SQL Server |
| SQL Server | Azure SQL Database o SQL Server local | Almacena los metadatos de `dbo.videos` |
| Azure Blob Storage | Opcional | Aloja los archivos MP4 y expone URLs públicas |
| CSS Modules | Incluido en Next.js | Estilos de la interfaz |
| ESLint | `^9` + `eslint-config-next` `16.1.6` | Revisión estática del código |
| Node.js | 20.9 o superior (probado con 24.21.0) | Entorno de ejecución |

> **Nota sobre el stack:** `mongoose`, `mysql2`, `express`, `cors`, `dotenv` y `@azure/storage-blob` no se usan en el código y fueron eliminados de `package.json`. La base de datos real es SQL Server y el único driver de base de datos es `mssql`.

## Requisitos previos

1. **Node.js 20.9+** y npm.
2. **SQL Server accesible**:
   - Azure SQL Database (modo nube), o
   - SQL Server Express / Developer / contenedor Docker (modo local).
3. **Opcional:** cuenta de Azure con Blob Storage si quieres alojar los videos en la nube. Para ejecutar en local no necesitas cuenta de Azure.
4. Un navegador moderno con soporte para `<video>` HTML5 (Chrome, Edge, Firefox o Safari).

## Instalación y configuración

### 1. Instalar dependencias

Desde la carpeta del proyecto:

```bash
npm install
```

### 2. Crear `.env.local`

El repositorio incluye la plantilla `.env.local.example` (sin credenciales reales). Cópiala:

```bash
cp .env.local.example .env.local
```

En PowerShell:

```powershell
Copy-Item .env.local.example .env.local
```

`.env.local` está ignorado por Git. Edítalo con los valores de tu entorno.

### 3. Variables de entorno

| Variable | ¿Obligatoria? | Default | Descripción |
| --- | --- | --- | --- |
| `AZURE_SQL_SERVER` | Sí | — | Servidor SQL Server. Azure: `tu-servidor.database.windows.net`. Local: `localhost` o IP/host. |
| `AZURE_SQL_DATABASE` | No | `miniyoutube` | Nombre de la base de datos. |
| `AZURE_SQL_USER` | Sí | — | Usuario de SQL Server. |
| `AZURE_SQL_PASSWORD` | Sí | — | Contraseña del usuario SQL. |
| `AZURE_SQL_PORT` | No | — | Puerto TCP local (por ejemplo `1433` o el puerto de tu instancia). |
| `AZURE_SQL_INSTANCE_NAME` | No | — | Nombre de instancia con nombre (por ejemplo `SQLEXPRESS`). |
| `AZURE_SQL_ENCRYPT` | No | `true` | Usa `false` en un SQL Server local sin cifrado. En Azure debe quedar `true`. |
| `AZURE_SQL_TRUST_SERVER_CERTIFICATE` | No | `false` | Usa `true` en SQL Server local con certificado autogenerado. En Azure debe quedar `false`. |
| `AZURE_STORAGE_ACCOUNT_NAME` | No | — | Si se define, los videos se cargan desde Azure Blob Storage. Si se omite, se usan archivos locales. |
| `AZURE_STORAGE_CONTAINER_NAME` | No | `videos` | Contenedor de blobs. |

El código no usa `AZURE_STORAGE_CONNECTION_STRING`: solo necesita el nombre de la cuenta de almacenamiento para construir URLs públicas.

### 4. Crear la base de datos y cargar datos demo

Ejecuta `database_setup.sql` en tu instancia de SQL Server. El script es idempotente: crea la base `miniyoutube`, la tabla `dbo.videos`, un índice por fecha e inserta tres registros de ejemplo solo si no existen.

Con `sqlcmd` en Windows (autenticación de Windows):

```bash
sqlcmd -S "localhost,1433" -E -C -f 65001 -i database_setup.sql
```

Ajusta `-S` a tu instancia. Por ejemplo, si usas una instancia con nombre: `-S "localhost\\SQLEXPRESS"`. Si tu instancia escucha en otro puerto TCP, usa `localhost,<puerto>`.

También puedes abrir `database_setup.sql` en SQL Server Management Studio (SSMS) o Azure Data Studio y ejecutarlo.

#### Alternativa: SQL Server en Docker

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

En macOS/Linux reemplaza `%cd%` por `$(pwd)`. Usa una contraseña propia.

#### Login SQL para SQL Server Express local

Si tu instancia local solo permite autenticación de Windows, el driver `mssql` necesita un usuario SQL. Créalo con un administrador:

```sql
CREATE LOGIN miniyoutube_app WITH PASSWORD = 'UnaPasswordFuerte!';
-- En la base miniyoutube:
CREATE USER miniyoutube_app FOR LOGIN miniyoutube_app;
ALTER ROLE db_datareader ADD MEMBER miniyoutube_app;
```

### 5. Configuración local recomendada

Para ejecutar sin Azure, usa la siguiente configuración en `.env.local` (ajusta servidor, puerto y credenciales):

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

Deja `AZURE_STORAGE_ACCOUNT_NAME` comentado o sin definir para que el backend devuelva URLs locales `/videos/<archivo>`. Los archivos de `public/videos/` ya están incluidos y coinciden con los `blob_Name` de los datos demo:

- `demo-catalogo.mp4`
- `demo-api.mp4`
- `demo-reproduccion.mp4`

### 6. Iniciar la aplicación

Modo desarrollo:

```bash
npm run dev
```

Abre [http://localhost:3000](http://localhost:3000).

Modo producción:

```bash
npm run build
npm run start
```

### 7. Configuración con Azure (opcional)

1. Crea un servidor lógico y una base de datos en Azure SQL Database.
2. Permite la IP de tu equipo en el firewall del servidor SQL.
3. Ejecuta `database_setup.sql` conectándote a Azure con SSMS, Azure Data Studio o `sqlcmd`.
4. Crea una cuenta de Azure Storage y un contenedor llamado `videos`.
5. Configura el acceso público de lectura a los blobs (nivel `Blob`) para que el navegador pueda reproducir las URLs directamente sin SAS.
6. Sube los tres MP4 demo (o tus propios videos) al contenedor y verifica que los nombres coincidan con `blob_Name`.
7. Configura `.env.local`:

```env
AZURE_SQL_SERVER=tu-servidor.database.windows.net
AZURE_SQL_DATABASE=miniyoutube
AZURE_SQL_USER=tu_usuario
AZURE_SQL_PASSWORD=tu_password
AZURE_STORAGE_ACCOUNT_NAME=tucuenta
AZURE_STORAGE_CONTAINER_NAME=videos
```

No definas `AZURE_SQL_ENCRYPT=false` ni `AZURE_SQL_TRUST_SERVER_CERTIFICATE=true` en Azure: los valores por defecto (`true` y `false`) son los seguros.

## Uso de la aplicación

### Encabezado y búsqueda

- El encabezado muestra el nombre **Mini YouTube** y un campo de búsqueda.
- La búsqueda se aplica mientras escribes, sobre el título y la descripción de los videos ya cargados.
- No distingue mayúsculas ni tildes: buscar `catalogo` también encuentra `catálogo`.
- El botón **×** aparece cuando hay texto y limpia la búsqueda.
- Debajo del encabezado se muestra un contador: por ejemplo `3 videos disponibles` o `Mostrando 1 de 3 videos para "api"`.

### Catálogo y reproducción

- Cada video se presenta en una tarjeta con el reproductor, el título, la descripción y los metadatos.
- Pulsa **Play** en los controles nativos del reproductor para ver el video. La duración se lee del archivo al cargar sus metadatos.
- Las vistas se muestran con formato compacto (`1.2K`, `1.5M`) y la fecha como texto relativo en español (`hoy`, `hace 1 día`, `hace 2 meses`).
- Si un archivo no existe o la URL de Azure no es accesible, la tarjeta muestra un aviso indicando que no se pudo cargar el video.

### Estados de la página

| Estado | Cuándo aparece |
| --- | --- |
| Cargando | Mientras se consulta `/api/videos`. |
| Error | Si la API falla o devuelve `success: false`; incluye botón **Reintentar**. |
| Catálogo vacío | Si la API responde correctamente pero no hay registros en `dbo.videos`. |
| Sin resultados | Si hay videos, pero ninguno coincide con la búsqueda local. |
| Video no disponible | Si el reproductor no puede cargar la URL del video. |

### Pruebas rápidas

Con la app corriendo y los datos demo:

1. Abre `http://localhost:3000` y confirma que se ven 3 tarjetas.
2. Escribe `api` en el buscador: debe quedar solo el video cuyo título menciona `API`.
3. Limpia la búsqueda con el botón **×**.
4. Escribe `no existe`: debe aparecer el estado **Sin resultados**.
5. Pulsa Play en cualquier tarjeta: el video debe reproducirse y avanzar el tiempo en los controles.

## Gestión de videos

Actualmente **no existe una interfaz ni un endpoint para subir videos**. Los registros se administran directamente en SQL Server y los archivos se colocan en Azure Blob Storage o en `public/videos`.

### Agregar un video en modo local

1. Copia tu archivo MP4 en `public/videos/`, por ejemplo `public/videos/mi-video.mp4`.
2. Inserta el registro en SQL Server:

```sql
USE miniyoutube;

INSERT INTO dbo.videos (id_video, titulo, descripcion, blob_Name, vistas)
VALUES (
    N'video004',
    N'Mi video de prueba',
    N'Descripción visible en el catálogo y usada por la búsqueda local.',
    N'mi-video.mp4',
    0
);
```

`fecha_subida` se completa automáticamente con `SYSUTCDATETIME()`. El campo `blob_Name` debe ser el nombre del archivo relativo a `public/videos/` (en modo local) o la clave del blob dentro del contenedor (en Azure). No incluyas `public/videos/` ni la URL completa en `blob_Name`.

### Agregar un video con Azure Blob Storage

1. Sube el MP4 al contenedor configurado (por defecto `videos`) con el nombre que usarás en `blob_Name`.
2. Verifica que el blob sea accesible públicamente o que el contenedor permita lectura de blobs.
3. Inserta el registro en `dbo.videos` con el nombre del blob.
4. Configura `AZURE_STORAGE_ACCOUNT_NAME` en `.env.local`.

La URL resultante será:

```text
https://<AZURE_STORAGE_ACCOUNT_NAME>.blob.core.windows.net/<AZURE_STORAGE_CONTAINER_NAME>/<blob_Name>
```

### Actualizar vistas u otros campos

Las vistas no se incrementan al reproducir. Si quieres cambiarlas manualmente:

```sql
UPDATE dbo.videos SET vistas = vistas + 1 WHERE id_video = N'video001';
```

### Eliminar un video

```sql
DELETE FROM dbo.videos WHERE id_video = N'video004';
```

Recuerda eliminar también el archivo de `public/videos/` o del contenedor de Azure si ya no se usará.

## API y backend

El backend expone únicamente dos endpoints:

| Método | Ruta | Descripción |
| --- | --- | --- |
| `GET` | `/api/videos` | Lista los videos de `dbo.videos` ordenados por fecha descendente. |
| `GET` | `/api/health` | Verifica la conexión a SQL Server con `SELECT 1`. |

### `GET /api/videos` — respuesta exitosa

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

- `videoUrl` es relativa (`/videos/...`) cuando no hay `AZURE_STORAGE_ACCOUNT_NAME`.
- Con Azure configurado, `videoUrl` es la URL pública del blob.
- Ante un error, devuelve HTTP `500` con `{ "success": false, "message": "..." }` y, en algunos casos, un campo `code`.

### `GET /api/health` — respuesta exitosa

```json
{
  "status": "OK",
  "timestamp": "2026-12-29T17:07:27.070Z",
  "message": "Backend y SQL Server funcionando correctamente",
  "database": "SQL Server conectado"
}
```

Si falla la conexión, responde HTTP `500` con `status: "ERROR"` y un mensaje sin exponer credenciales.

Los detalles técnicos del contrato, la conexión compartida y el manejo de errores están en [`BACKEND.md`](BACKEND.md).

## Solución de problemas

| Síntoma | Causa probable | Solución |
| --- | --- | --- |
| La página muestra `Error al cargar videos` y el mensaje `Faltan variables de entorno de SQL Server: ...` | No existe `.env.local` o faltan `AZURE_SQL_SERVER`, `AZURE_SQL_USER` o `AZURE_SQL_PASSWORD`. | Crea `.env.local` a partir de `.env.local.example` y completa los valores. Reinicia `npm run dev`. |
| Error `Credenciales incorrectas de SQL Server` | Usuario/contraseña incorrectos o el login no existe en la instancia. | Verifica las credenciales y que el login SQL tenga acceso a la base `miniyoutube`. |
| Error `Timeout: revisa el firewall o la red de SQL Server` | El servidor no responde, el puerto está bloqueado o falta la regla de firewall de Azure. | Comprueba host, puerto y conectividad; en Azure agrega tu IP en el firewall del servidor SQL. |
| Error `La tabla "videos" no existe` | No se ejecutó `database_setup.sql` en la base correcta. | Ejecuta el script o revisa `AZURE_SQL_DATABASE`. |
| Error de certificado o SSL al conectar a SQL Server local | El servidor local usa un certificado autogenerado. | Define `AZURE_SQL_ENCRYPT=false` y `AZURE_SQL_TRUST_SERVER_CERTIFICATE=true` solo en local. |
| El video muestra `No se pudo cargar el video` con URL local | El archivo no está en `public/videos/` o el nombre no coincide con `blob_Name`. | Revisa que el archivo exista, que el nombre coincida exactamente y que no haya `AZURE_STORAGE_ACCOUNT_NAME` definido si quieres usar el modo local. |
| El video falla con URL de Azure Blob Storage | El contenedor o blob es privado, o el nombre de la cuenta es incorrecto. | Verifica la URL en el navegador; habilita lectura pública de blobs temporalmente para la demo o implementa SAS/proxy. |
| El buscador no filtra | El texto no aparece en título ni descripción, o la API devolvió una lista vacía. | Prueba con `api` o `demo`; revisa los registros de `dbo.videos` y la respuesta de `/api/videos`. |
| `npm run build` o `npm run dev` ocupan otro puerto | Ya hay otro proceso usando el puerto 3000. | Detén el proceso anterior o ejecuta `npm run dev -- -p 3001`. |
| No aparecen los videos demo y la API devuelve `count: 0` | La tabla existe pero está vacía o los registros no se insertaron. | Vuelve a ejecutar `database_setup.sql`; el script inserta los datos faltantes sin duplicar los existentes. |

Para revisar el estado del backend:

```bash
curl http://localhost:3000/api/health
curl http://localhost:3000/api/videos
```

## Limitaciones y próximos pasos

Limitaciones actuales:

- Solo lectura de videos: no hay subida ni administración desde la interfaz.
- Sin autenticación ni control de acceso.
- Sin interacción social (likes, comentarios, compartir) ni contador de vistas dinámico.
- Sin búsqueda del lado del servidor, paginación ni orden configurable.
- Sin URLs firmadas para blobs privados.
- Sin pruebas automatizadas.

Mejoras sugeridas:

1. Endpoint `POST /api/videos` con validación de archivo, autenticación y almacenamiento en Azure Blob.
2. URLs SAS de corta duración o proxy de streaming para contenido privado.
3. Incremento de vistas al iniciar la reproducción y paginación en `GET /api/videos`.
4. Pruebas de API con Vitest o Jest y pruebas E2E con Playwright.
5. Despliegue en un proveedor compatible con Next.js y SQL Server accesible públicamente.

## Referencia rápida

### Comandos

```bash
npm install        # Instalar dependencias
cp .env.local.example .env.local   # Crear entorno local (PowerShell: Copy-Item)
npm run dev        # Desarrollo en http://localhost:3000
npm run build      # Build de producción
npm run start      # Servir build de producción
npm run lint       # Revisar con ESLint
```

### URLs

- Aplicación: `http://localhost:3000`
- Catálogo de videos: `GET http://localhost:3000/api/videos`
- Salud del backend: `GET http://localhost:3000/api/health`

### Archivos clave

- `src/app/page.js`: catálogo, búsqueda local, reproductor y estados de la interfaz.
- `src/app/page.module.css`: estilos de la interfaz.
- `src/app/layout.js`: layout raíz y metadatos.
- `src/lib/db.js`: configuración de SQL Server y pool compartido.
- `src/app/api/videos/route.js`: endpoint del catálogo y construcción de `videoUrl`.
- `src/app/api/health/route.js`: endpoint de salud.
- `database_setup.sql`: base de datos, tabla, índice y datos demo.
- `.env.local.example`: plantilla de variables de entorno.
- `public/videos/`: videos demo para el modo local.
- `docs/screenshots/` y `docs/demo.gif`: capturas y demostración visual.

### Documentación relacionada

- [`README.md`](README.md): presentación general, arquitectura, instalación y configuración.
- [`BACKEND.md`](BACKEND.md): documentación técnica del backend y de los endpoints.

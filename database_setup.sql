-- ============================================================
-- Mini YouTube - Script de creación de base de datos y datos demo
-- Compatible con Azure SQL Database y SQL Server 2019+ / Express.
-- Ejecutar con sqlcmd o desde SQL Server Management Studio (SSMS).
-- ============================================================

IF DB_ID(N'miniyoutube') IS NULL
BEGIN
    CREATE DATABASE miniyoutube;
END
GO

USE miniyoutube;
GO

-- Tabla dbo.videos con las columnas que consulta /api/videos
IF OBJECT_ID(N'dbo.videos', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.videos (
        id_video NVARCHAR(64) NOT NULL PRIMARY KEY,
        titulo NVARCHAR(200) NOT NULL,
        descripcion NVARCHAR(MAX) NULL,
        blob_Name NVARCHAR(255) NOT NULL,
        fecha_subida DATETIME2 NOT NULL CONSTRAINT DF_videos_fecha_subida DEFAULT SYSUTCDATETIME(),
        vistas INT NOT NULL CONSTRAINT DF_videos_vistas DEFAULT 0
    );
END
GO

-- Índice para ordenar el catálogo por fecha
IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE name = N'IX_videos_fecha_subida' AND object_id = OBJECT_ID(N'dbo.videos')
)
BEGIN
    CREATE INDEX IX_videos_fecha_subida ON dbo.videos(fecha_subida DESC);
END
GO

-- Datos de ejemplo (idempotentes)
IF NOT EXISTS (SELECT 1 FROM dbo.videos WHERE id_video = N'video001')
BEGIN
    INSERT INTO dbo.videos (id_video, titulo, descripcion, blob_Name, fecha_subida, vistas)
    VALUES (
        N'video001',
        N'Demo: recorrido por el catálogo',
        N'Video de ejemplo que muestra el catálogo de Mini YouTube con búsqueda local y reproducción integrada.',
        N'demo-catalogo.mp4',
        DATEADD(HOUR, -2, SYSUTCDATETIME()),
        128
    );
END
GO

IF NOT EXISTS (SELECT 1 FROM dbo.videos WHERE id_video = N'video002')
BEGIN
    INSERT INTO dbo.videos (id_video, titulo, descripcion, blob_Name, fecha_subida, vistas)
    VALUES (
        N'video002',
        N'Demo: API con Next.js y SQL Server',
        N'Recorrido por los endpoints GET /api/videos y GET /api/health y la consulta a la tabla dbo.videos.',
        N'demo-api.mp4',
        DATEADD(DAY, -1, SYSUTCDATETIME()),
        342
    );
END
GO

IF NOT EXISTS (SELECT 1 FROM dbo.videos WHERE id_video = N'video003')
BEGIN
    INSERT INTO dbo.videos (id_video, titulo, descripcion, blob_Name, fecha_subida, vistas)
    VALUES (
        N'video003',
        N'Demo: reproducción desde Azure Blob Storage',
        N'Clip de prueba para la reproducción en el navegador usando videos locales en public/videos o Azure Blob Storage.',
        N'demo-reproduccion.mp4',
        DATEADD(DAY, -2, SYSUTCDATETIME()),
        87
    );
END
GO

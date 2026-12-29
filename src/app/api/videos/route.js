import { NextResponse } from 'next/server';
import { getPool } from '@/lib/db';

export const dynamic = 'force-dynamic';

/**
 * Construye la URL publica del video:
 * - Si AZURE_STORAGE_ACCOUNT_NAME esta definido, apunta a Azure Blob Storage.
 * - Si no, usa el archivo local servido por Next.js desde public/videos.
 */
const buildVideoUrl = (blobName) => {
  const container = process.env.AZURE_STORAGE_CONTAINER_NAME || 'videos';
  const account = process.env.AZURE_STORAGE_ACCOUNT_NAME;
  const nombreSeguro = String(blobName)
    .split('/')
    .map(encodeURIComponent)
    .join('/');

  if (!account) {
    return `/videos/${nombreSeguro}`;
  }

  return `https://${account}.blob.core.windows.net/${container}/${nombreSeguro}`;
};

// GET /api/videos -> lista los videos registrados en SQL Server
export async function GET() {
  try {
    const pool = await getPool();

    const result = await pool.request().query(`
      SELECT
        id_video,
        titulo,
        descripcion,
        blob_Name,
        fecha_subida,
        vistas
      FROM dbo.videos
      ORDER BY fecha_subida DESC
    `);

    const data = result.recordset.map((video) => ({
      videoId: video.id_video,
      title: video.titulo,
      description: video.descripcion,
      views: video.vistas,
      uploadedAt: video.fecha_subida,
      videoUrl: buildVideoUrl(video.blob_Name),
    }));

    return NextResponse.json({
      success: true,
      count: data.length,
      data,
    });
  } catch (error) {
    console.error('Error en GET /api/videos:', error);

    if (error.code === 'CONFIG_INCOMPLETA') {
      return NextResponse.json(
        { success: false, message: error.message },
        { status: 500 }
      );
    }

    if (error.code === 'ELOGIN') {
      return NextResponse.json(
        {
          success: false,
          message: 'Credenciales incorrectas de SQL Server',
        },
        { status: 500 }
      );
    }

    if (error.code === 'ETIMEOUT') {
      return NextResponse.json(
        {
          success: false,
          message: 'Timeout: revisa el firewall o la red de SQL Server',
        },
        { status: 500 }
      );
    }

    if (
      error.code === 'EREQUEST' &&
      typeof error.message === 'string' &&
      error.message.includes('Invalid object name')
    ) {
      return NextResponse.json(
        { success: false, message: 'La tabla "videos" no existe' },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        success: false,
        message: 'Error interno al consultar los videos',
        code: error.code || 'ERROR_DESCONOCIDO',
      },
      { status: 500 }
    );
  }
}

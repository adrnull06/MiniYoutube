import { NextResponse } from 'next/server';
import { getPool } from '@/lib/db';

export const dynamic = 'force-dynamic';

// GET /api/health -> verifica que la API y SQL Server respondan
export async function GET() {
  try {
    const pool = await getPool();
    await pool.request().query('SELECT 1 AS test');

    return NextResponse.json({
      status: 'OK',
      timestamp: new Date().toISOString(),
      message: 'Backend y SQL Server funcionando correctamente',
      database: 'SQL Server conectado',
    });
  } catch (error) {
    console.error('Error en GET /api/health:', error);

    return NextResponse.json(
      {
        status: 'ERROR',
        timestamp: new Date().toISOString(),
        message:
          error.code === 'CONFIG_INCOMPLETA'
            ? error.message
            : 'Error en la conexion a SQL Server',
      },
      { status: 500 }
    );
  }
}

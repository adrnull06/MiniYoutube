import sql from 'mssql';

const parseBool = (value, fallback) => {
  if (value === undefined || value === '') return fallback;
  return value.toLowerCase() === 'true';
};

/**
 * Construye la configuración de conexión a SQL Server.
 * Por defecto usa las opciones seguras de Azure SQL (encrypt=true,
 * trustServerCertificate=false). Para SQL Server local se pueden ajustar
 * con las variables opcionales AZURE_SQL_ENCRYPT,
 * AZURE_SQL_TRUST_SERVER_CERTIFICATE, AZURE_SQL_PORT y AZURE_SQL_INSTANCE_NAME.
 */
export function getSqlConfig() {
  const requeridas = ['AZURE_SQL_SERVER', 'AZURE_SQL_USER', 'AZURE_SQL_PASSWORD'];
  const faltantes = requeridas.filter((key) => !process.env[key]);

  if (faltantes.length > 0) {
    const error = new Error(
      `Faltan variables de entorno de SQL Server: ${faltantes.join(', ')}. Revisa .env.local`
    );
    error.code = 'CONFIG_INCOMPLETA';
    throw error;
  }

  const options = {
    encrypt: parseBool(process.env.AZURE_SQL_ENCRYPT, true),
    trustServerCertificate: parseBool(
      process.env.AZURE_SQL_TRUST_SERVER_CERTIFICATE,
      false
    ),
    enableArithAbort: true,
  };

  if (process.env.AZURE_SQL_INSTANCE_NAME) {
    options.instanceName = process.env.AZURE_SQL_INSTANCE_NAME;
  }

  const config = {
    user: process.env.AZURE_SQL_USER,
    password: process.env.AZURE_SQL_PASSWORD,
    server: process.env.AZURE_SQL_SERVER,
    database: process.env.AZURE_SQL_DATABASE || 'miniyoutube',
    options,
    connectionTimeout: 30000,
    requestTimeout: 30000,
    pool: {
      max: 10,
      min: 0,
      idleTimeoutMillis: 100000,
    },
  };

  if (process.env.AZURE_SQL_PORT) {
    config.port = Number(process.env.AZURE_SQL_PORT);
  }

  return config;
}

// Pool compartido entre peticiones (se reutiliza mientras viva el proceso).
let poolPromise;

export function getPool() {
  if (!poolPromise) {
    poolPromise = new sql.ConnectionPool(getSqlConfig())
      .connect()
      .then((pool) => {
        console.log('Conectado a SQL Server');
        return pool;
      })
      .catch((error) => {
        poolPromise = undefined;
        throw error;
      });
  }

  return poolPromise;
}

export function validateEnv(config: Record<string, unknown>) {
  const secret = config.JWT_SECRET;
  if (typeof secret !== 'string' || secret.trim() === '') {
    throw new Error(
      'JWT_SECRET wajib diisi di file .env (aplikasi tidak mau start tanpa secret)',
    );
  }

  const rawPort = config.PORT;
  if (rawPort !== undefined && rawPort !== null && String(rawPort).trim() !== '') {
    const portStr = String(rawPort).trim();
    const port = Number(portStr);
    if (!/^\d+$/.test(portStr) || !Number.isInteger(port) || port < 1 || port > 65535) {
      throw new Error('PORT harus berupa bilangan bulat antara 1 sampai 65535');
    }
  }

  const rawCorsOrigin = config.CORS_ORIGIN;
  if (typeof rawCorsOrigin === 'string' && rawCorsOrigin.trim() !== '') {
    const origins = rawCorsOrigin
      .split(',')
      .map((origin) => origin.trim())
      .filter((origin) => origin.length > 0);
    if (origins.includes('*')) {
      throw new Error('CORS_ORIGIN tidak boleh menggunakan wildcard "*"');
    }
  }

  if (config.NODE_ENV === 'production') {
    const dbUrl = config.DATABASE_URL;
    if (
      typeof dbUrl !== 'string' ||
      dbUrl.trim() === '' ||
      (!dbUrl.trim().startsWith('postgresql://') &&
        !dbUrl.trim().startsWith('postgres://'))
    ) {
      throw new Error(
        'DATABASE_URL wajib diisi dengan connection string PostgreSQL yang valid di environment production',
      );
    }

    if (typeof rawCorsOrigin !== 'string' || rawCorsOrigin.trim() === '') {
      throw new Error('CORS_ORIGIN wajib diisi di environment production');
    }
  }

  return config;
}

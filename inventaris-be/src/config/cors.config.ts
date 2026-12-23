import type { CorsOptions } from '@nestjs/common/interfaces/external/cors-options.interface.js';

export const DEFAULT_CORS_ORIGIN = 'http://localhost:5173';

export function parseCorsOrigins(raw?: string): string[] {
  if (typeof raw !== 'string' || raw.trim() === '') {
    return [DEFAULT_CORS_ORIGIN];
  }

  const origins = raw
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter((origin) => origin.length > 0);

  if (origins.includes('*')) {
    throw new Error('CORS_ORIGIN tidak boleh menggunakan wildcard "*"');
  }

  if (origins.length === 0) {
    return [DEFAULT_CORS_ORIGIN];
  }

  return Array.from(new Set(origins));
}

export function buildCorsOptions(raw?: string): CorsOptions {
  return {
    origin: parseCorsOrigins(raw),
    methods: ['GET', 'HEAD', 'PUT', 'PATCH', 'POST', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    optionsSuccessStatus: 204,
  };
}

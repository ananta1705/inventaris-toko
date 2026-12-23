import { describe, expect, it } from 'vitest';
import {
  buildCorsOptions,
  DEFAULT_CORS_ORIGIN,
  parseCorsOrigins,
} from './cors.config.js';

describe('cors.config', () => {
  it('defaults to localhost:5173 when undefined or blank', () => {
    expect(parseCorsOrigins(undefined)).toEqual([DEFAULT_CORS_ORIGIN]);
    expect(parseCorsOrigins('')).toEqual([DEFAULT_CORS_ORIGIN]);
    expect(parseCorsOrigins('   ,  ')).toEqual([DEFAULT_CORS_ORIGIN]);
  });

  it('parses comma-separated origins, trims spaces, and strips trailing slashes', () => {
    expect(
      parseCorsOrigins(' https://app.vercel.app/ , http://localhost:5173/ '),
    ).toEqual(['https://app.vercel.app', 'http://localhost:5173']);
  });

  it('deduplicates repeated origins', () => {
    expect(
      parseCorsOrigins(
        'https://app.vercel.app,https://app.vercel.app/,http://localhost:5173',
      ),
    ).toEqual(['https://app.vercel.app', 'http://localhost:5173']);
  });

  it('throws when wildcard "*" is provided', () => {
    expect(() => parseCorsOrigins('*')).toThrow(
      'CORS_ORIGIN tidak boleh menggunakan wildcard "*"',
    );
    expect(() => parseCorsOrigins('https://app.vercel.app, *')).toThrow(
      'CORS_ORIGIN tidak boleh menggunakan wildcard "*"',
    );
  });

  it('builds CorsOptions with required headers and 204 preflight status', () => {
    const options = buildCorsOptions('https://app.vercel.app/');
    expect(options.origin).toEqual(['https://app.vercel.app']);
    expect(options.allowedHeaders).toEqual(['Content-Type', 'Authorization']);
    expect(options.optionsSuccessStatus).toBe(204);
    expect(options.methods).toEqual([
      'GET',
      'HEAD',
      'PUT',
      'PATCH',
      'POST',
      'DELETE',
      'OPTIONS',
    ]);
  });
});

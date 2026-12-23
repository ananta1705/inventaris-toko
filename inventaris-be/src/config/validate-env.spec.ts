import { describe, expect, it } from 'vitest';
import { validateEnv } from './validate-env.js';

describe('validateEnv', () => {
  it('throws when JWT_SECRET is missing', () => {
    expect(() => validateEnv({})).toThrow(
      'JWT_SECRET wajib diisi di file .env (aplikasi tidak mau start tanpa secret)',
    );
  });

  it('throws when JWT_SECRET is blank', () => {
    expect(() => validateEnv({ JWT_SECRET: '   ' })).toThrow(
      'JWT_SECRET wajib diisi di file .env (aplikasi tidak mau start tanpa secret)',
    );
  });

  it('returns config when JWT_SECRET is present', () => {
    const cfg = { JWT_SECRET: 'super-secret-value' };
    expect(validateEnv(cfg)).toEqual(cfg);
  });

  it('throws when PORT is invalid', () => {
    expect(() =>
      validateEnv({ JWT_SECRET: 'super-secret-value', PORT: 'abc' }),
    ).toThrow('PORT harus berupa bilangan bulat antara 1 sampai 65535');
    expect(() =>
      validateEnv({ JWT_SECRET: 'super-secret-value', PORT: '0' }),
    ).toThrow('PORT harus berupa bilangan bulat antara 1 sampai 65535');
    expect(() =>
      validateEnv({ JWT_SECRET: 'super-secret-value', PORT: '70000' }),
    ).toThrow('PORT harus berupa bilangan bulat antara 1 sampai 65535');
  });

  it('accepts valid PORT', () => {
    const cfg = { JWT_SECRET: 'super-secret-value', PORT: '8080' };
    expect(validateEnv(cfg)).toEqual(cfg);
  });

  it('throws when CORS_ORIGIN contains wildcard "*"', () => {
    expect(() =>
      validateEnv({ JWT_SECRET: 'super-secret-value', CORS_ORIGIN: '*' }),
    ).toThrow('CORS_ORIGIN tidak boleh menggunakan wildcard "*"');
  });

  it('throws in production when DATABASE_URL is missing or invalid', () => {
    expect(() =>
      validateEnv({
        NODE_ENV: 'production',
        JWT_SECRET: 'super-secret-value',
        CORS_ORIGIN: 'https://app.vercel.app',
      }),
    ).toThrow(
      'DATABASE_URL wajib diisi dengan connection string PostgreSQL yang valid di environment production',
    );
    expect(() =>
      validateEnv({
        NODE_ENV: 'production',
        JWT_SECRET: 'super-secret-value',
        DATABASE_URL: 'mysql://user:pass@host/db',
        CORS_ORIGIN: 'https://app.vercel.app',
      }),
    ).toThrow(
      'DATABASE_URL wajib diisi dengan connection string PostgreSQL yang valid di environment production',
    );
  });

  it('throws in production when CORS_ORIGIN is missing', () => {
    expect(() =>
      validateEnv({
        NODE_ENV: 'production',
        JWT_SECRET: 'super-secret-value',
        DATABASE_URL: 'postgresql://user:pass@host:5432/db?sslmode=require',
      }),
    ).toThrow('CORS_ORIGIN wajib diisi di environment production');
  });

  it('passes in production without AI_API_KEY', () => {
    const cfg = {
      NODE_ENV: 'production',
      JWT_SECRET: 'super-secret-value',
      DATABASE_URL: 'postgresql://user:pass@host:5432/db?sslmode=require',
      CORS_ORIGIN: 'https://app.vercel.app',
    };
    expect(validateEnv(cfg)).toEqual(cfg);
  });
});

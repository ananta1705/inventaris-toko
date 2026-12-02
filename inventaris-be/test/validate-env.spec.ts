import { describe, expect, it } from 'vitest';
import { validateEnv } from '../src/config/validate-env.js';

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
});
